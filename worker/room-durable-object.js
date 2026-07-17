import { RECONNECT_GRACE_MS } from "./constants.js";
import { send } from "./socket-compat.js";
import {
  normalizePayload,
  normalizeRoomCode,
  validateName,
  validateRoomCode,
  validateVote,
  validateTopic
} from "./validators.js";
import {
  clearReconnectTimeout,
  createParticipant,
  createRoom,
  findParticipant,
  findParticipantByParticipantId,
  findParticipantBySocketId,
  generateRoomCode,
  getParticipantId,
  getPublicRoomState,
  isRoomMaster
} from "./room-state.js";

export class RoomDurableObject {
  constructor(state, env) {
    this.state = state;
    this.env = env;

    this.rooms = new Map();
    this.connections = new Map();
  }

  async fetch(request) {
    const upgradeHeader = request.headers.get("Upgrade");

    if (upgradeHeader !== "websocket") {
      return new Response("Room Durable Object is ready.");
    }

    const webSocketPair = new WebSocketPair();
    const [client, server] = Object.values(webSocketPair);

    const connectionId =
      crypto.randomUUID ? crypto.randomUUID() : String(Date.now());

    server.accept();

    this.connections.set(connectionId, {
      socket: server,
      connectionId,
      roomCode: null,
      participantId: null,
      name: null
    });

    server.addEventListener("message", (event) => {
      this.handleMessage(connectionId, event.data);
    });

    server.addEventListener("close", () => {
      this.handleDisconnect(connectionId);
    });

    server.addEventListener("error", () => {
      this.handleDisconnect(connectionId);
    });

    return new Response(null, {
      status: 101,
      webSocket: client
    });
  }

  handleMessage(connectionId, rawMessage) {
    let message;

    try {
      message = JSON.parse(rawMessage);
    } catch {
      return;
    }

    const eventName = message.event;
    const payload = message.payload;

    if (!eventName) {
      return;
    }

    if (eventName === "create_room") {
      this.handleCreateRoom(connectionId, payload);
      return;
    }

    if (eventName === "join_room") {
      this.handleJoinRoom(connectionId, payload);
      return;
    }

    if (eventName === "cast_vote") {
      this.handleCastVote(connectionId, payload);
      return;
    }

    if (eventName === "reveal_votes") {
      this.handleRevealVotes(connectionId);
      return;
    }

    if (eventName === "reset_votes") {
      this.handleResetVotes(connectionId);
      return;
    }

    if (eventName === "update_topic") {
      this.handleUpdateTopic(connectionId, payload);
      return;
    }

    if (eventName === "transfer_master") {
      this.handleTransferMaster(connectionId, payload);
      return;
    }

    if (eventName === "leave_room") {
      this.handleLeaveRoom(connectionId);
    }
  }

  emitError(connectionId, code) {
    const connectionData = this.connections.get(connectionId);
    send(connectionData?.socket, "error_message", { code });
  }

  broadcastRoomState(roomCode) {
    const room = this.rooms.get(roomCode);

    if (!room) {
      return;
    }

    const publicState = getPublicRoomState(room);

    for (const connectionData of this.connections.values()) {
      if (connectionData.roomCode === roomCode) {
        send(connectionData.socket, "room_state", publicState);
      }
    }
  }

  bindConnectionToParticipant(connectionId, roomCode, participant) {
    const connectionData = this.connections.get(connectionId);

    if (!connectionData) {
      return;
    }

    connectionData.roomCode = roomCode;
    connectionData.participantId = participant.participantId;
    connectionData.name = participant.name;

    participant.socketId = connectionId;
    participant.disconnectedAt = null;

    clearReconnectTimeout(participant);
  }

  handleCreateRoom(connectionId, payload) {
    const connectionData = this.connections.get(connectionId);
    const data = normalizePayload(payload);
    const name = String(data.name || "");
    const nameError = validateName(name);

    if (nameError) {
      this.emitError(connectionId, nameError);
      return;
    }

    if (connectionData?.roomCode) {
      this.removeConnectionFromRoom(connectionId, true);
    }

    const trimmedName = name.trim();
    const participantId = getParticipantId(data, connectionId);
    const roomCode = generateRoomCode(this.rooms);

    const room = createRoom({
      roomCode,
      masterConnectionId: connectionId,
      masterParticipantId: participantId,
      masterName: trimmedName
    });

    this.rooms.set(roomCode, room);

    const masterParticipant = room.participants[0];

    this.bindConnectionToParticipant(connectionId, roomCode, masterParticipant);

    send(connectionData.socket, "room_created", {
      roomCode,
      participantId
    });

    this.broadcastRoomState(roomCode);
  }

  handleJoinRoom(connectionId, payload) {
    const connectionData = this.connections.get(connectionId);
    const data = normalizePayload(payload);
    const name = String(data.name || "");
    const roomCode = normalizeRoomCode(data.roomCode);

    const nameError = validateName(name);

    if (nameError) {
      this.emitError(connectionId, nameError);
      return;
    }

    const roomCodeError = validateRoomCode(roomCode);

    if (roomCodeError) {
      this.emitError(connectionId, roomCodeError);
      return;
    }

    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    if (connectionData?.roomCode && connectionData.roomCode !== roomCode) {
      this.removeConnectionFromRoom(connectionId, true);
    }

    const trimmedName = name.trim();
    const participantId = getParticipantId(data, connectionId);

    let participant = findParticipantByParticipantId(room, participantId);

    if (!participant) {
      participant = findParticipantBySocketId(room, connectionId);
    }

    if (!participant) {
      const disconnectedSameNameParticipants = room.participants.filter(
        (currentParticipant) =>
          currentParticipant.name === trimmedName &&
          currentParticipant.disconnectedAt
      );

      if (disconnectedSameNameParticipants.length === 1) {
        participant = disconnectedSameNameParticipants[0];
        participant.participantId = participantId;
      }
    }

    if (!participant) {
      participant = createParticipant({
        connectionId,
        participantId,
        name: trimmedName
      });

      room.participants.push(participant);
    }

    participant.name = trimmedName;
    room.updatedAt = Date.now();

    if (room.masterParticipantId === participant.participantId) {
      room.masterSocketId = connectionId;
    }

    this.bindConnectionToParticipant(connectionId, roomCode, participant);

    send(connectionData.socket, "room_joined", {
      roomCode,
      participantId: participant.participantId
    });

    this.broadcastRoomState(roomCode);
  }

  handleCastVote(connectionId, payload) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;
    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    const data =
      typeof payload === "string"
        ? { vote: payload }
        : normalizePayload(payload);

    const vote = data.vote;
    const voteError = validateVote(vote);

    if (voteError) {
      this.emitError(connectionId, voteError);
      return;
    }

    if (room.votesRevealed) {
      this.emitError(connectionId, "VOTES_ALREADY_REVEALED");
      return;
    }

    const participant = findParticipant(
      room,
      connectionData.participantId || connectionId
    );

    if (!participant) {
      this.emitError(connectionId, "PARTICIPANT_NOT_FOUND");
      return;
    }

    participant.vote = vote;
    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }

  handleRevealVotes(connectionId) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;
    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    if (!isRoomMaster(connectionData, room)) {
      this.emitError(connectionId, "ONLY_MASTER_CAN_REVEAL");
      return;
    }

    room.votesRevealed = true;
    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }

  handleResetVotes(connectionId) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;
    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    if (!isRoomMaster(connectionData, room)) {
      this.emitError(connectionId, "ONLY_MASTER_CAN_RESET");
      return;
    }

    room.participants.forEach((participant) => {
      participant.vote = null;
    });

    room.votesRevealed = false;
    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }

  handleUpdateTopic(connectionId, payload) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;
    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    if (!isRoomMaster(connectionData, room)) {
      this.emitError(connectionId, "ONLY_MASTER_CAN_UPDATE_TOPIC");
      return;
    }

    const data =
      typeof payload === "string"
        ? { topic: payload }
        : normalizePayload(payload);

    const topic = String(data.topic || "");
    const topicError = validateTopic(topic);

    if (topicError) {
      this.emitError(connectionId, topicError);
      return;
    }

    room.topic = topic.trim();
    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }

  handleTransferMaster(connectionId, payload) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;
    const room = this.rooms.get(roomCode);

    if (!room) {
      this.emitError(connectionId, "ROOM_NOT_FOUND");
      return;
    }

    if (!isRoomMaster(connectionData, room)) {
      this.emitError(connectionId, "ONLY_MASTER_CAN_TRANSFER");
      return;
    }

    const data =
      typeof payload === "string"
        ? { targetSocketId: payload }
        : normalizePayload(payload);

    const targetIdentifier =
      data.targetParticipantId ||
      data.targetSocketId ||
      data.socketId;

    const targetParticipant = findParticipant(room, targetIdentifier);

    if (!targetParticipant) {
      this.emitError(connectionId, "PARTICIPANT_NOT_FOUND");
      return;
    }

    room.masterParticipantId = targetParticipant.participantId;
    room.masterSocketId = targetParticipant.socketId;
    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }

  handleLeaveRoom(connectionId) {
    const connectionData = this.connections.get(connectionId);

    this.removeConnectionFromRoom(connectionId, true);

    send(connectionData?.socket, "left_room");
  }

  handleDisconnect(connectionId) {
    this.removeConnectionFromRoom(connectionId, false);
    this.connections.delete(connectionId);
  }

  removeConnectionFromRoom(connectionId, immediate) {
    const connectionData = this.connections.get(connectionId);
    const roomCode = connectionData?.roomCode;

    if (!roomCode) {
      return;
    }

    const room = this.rooms.get(roomCode);

    if (!room) {
      return;
    }

    const participant = findParticipantBySocketId(room, connectionId);

    if (!participant) {
      return;
    }

    if (!immediate) {
      participant.disconnectedAt = Date.now();

      clearReconnectTimeout(participant);

      participant.reconnectTimeoutId = setTimeout(() => {
        this.removeParticipant(roomCode, participant.participantId);
      }, RECONNECT_GRACE_MS);

      this.broadcastRoomState(roomCode);
      return;
    }

    this.removeParticipant(roomCode, participant.participantId);

    connectionData.roomCode = null;
    connectionData.participantId = null;
    connectionData.name = null;
  }

  removeParticipant(roomCode, participantId) {
    const room = this.rooms.get(roomCode);

    if (!room) {
      return;
    }

    const participantIndex = room.participants.findIndex(
      (participant) => participant.participantId === participantId
    );

    if (participantIndex === -1) {
      return;
    }

    const [removedParticipant] = room.participants.splice(participantIndex, 1);

    clearReconnectTimeout(removedParticipant);

    if (room.participants.length === 0) {
      this.rooms.delete(roomCode);
      return;
    }

    if (room.masterParticipantId === removedParticipant.participantId) {
      const nextMaster =
        room.participants.find((participant) => !participant.disconnectedAt) ||
        room.participants[0];

      room.masterParticipantId = nextMaster.participantId;
      room.masterSocketId = nextMaster.socketId;
    }

    room.updatedAt = Date.now();

    this.broadcastRoomState(roomCode);
  }
}
