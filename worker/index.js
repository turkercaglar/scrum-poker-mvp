const VALID_VOTES = ["XXS", "XS", "S", "M", "L", "XL", "?"];
const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECONNECT_GRACE_MS = 30 * 1000;

const SOCKET_IO_COMPAT_SCRIPT = `
(function () {
  function createSocket() {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = protocol + "//" + window.location.host + "/ws";

    const handlers = new Map();
    const pendingMessages = [];

    const socket = {
      id:
        window.crypto && window.crypto.randomUUID
          ? window.crypto.randomUUID()
          : String(Date.now()) + "-" + Math.random().toString(16).slice(2),
      connected: false,

      on(eventName, callback) {
        if (!handlers.has(eventName)) {
          handlers.set(eventName, []);
        }

        handlers.get(eventName).push(callback);
        return socket;
      },

      emit(eventName, payload) {
        const message = {
          event: eventName,
          payload
        };

        if (socket.connected && socket._ws.readyState === WebSocket.OPEN) {
          socket._ws.send(JSON.stringify(message));
          return;
        }

        pendingMessages.push(message);
      }
    };

    function trigger(eventName, payload) {
      const eventHandlers = handlers.get(eventName) || [];

      eventHandlers.forEach((callback) => {
        callback(payload);
      });
    }

    const ws = new WebSocket(wsUrl);
    socket._ws = ws;

    ws.addEventListener("open", () => {
      socket.connected = true;

      trigger("connect");

      while (pendingMessages.length > 0) {
        ws.send(JSON.stringify(pendingMessages.shift()));
      }
    });

    ws.addEventListener("message", (messageEvent) => {
      try {
        const message = JSON.parse(messageEvent.data);

        if (!message.event) {
          return;
        }

        trigger(message.event, message.payload);
      } catch {
        // Geçersiz mesaj gelirse uygulamayı bozma.
      }
    });

    ws.addEventListener("close", () => {
      socket.connected = false;
      trigger("disconnect");
    });

    ws.addEventListener("error", () => {
      trigger("connect_error");
    });

    return socket;
  }

  window.io = createSocket;
})();
`;

function send(socket, event, payload) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(
    JSON.stringify({
      event,
      payload
    })
  );
}

function normalizePayload(payload) {
  if (payload && typeof payload === "object") {
    return payload;
  }

  return {};
}

function normalizeRoomCode(roomCode) {
  return String(roomCode || "")
    .trim()
    .toUpperCase();
}

function generateRoomCode(existingRooms) {
  let code = "";

  do {
    code = "";

    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      const randomIndex = Math.floor(Math.random() * ROOM_CODE_CHARS.length);
      code += ROOM_CODE_CHARS[randomIndex];
    }
  } while (existingRooms.has(code));

  return code;
}

function validateName(name) {
  if (typeof name !== "string" || name.trim().length === 0) {
    return "NAME_REQUIRED";
  }

  if (name.trim().length > 24) {
    return "NAME_TOO_LONG";
  }

  return null;
}

function validateRoomCode(roomCode) {
  const normalizedRoomCode = normalizeRoomCode(roomCode);

  if (!normalizedRoomCode) {
    return "ROOM_CODE_REQUIRED";
  }

  if (normalizedRoomCode.length !== ROOM_CODE_LENGTH) {
    return "ROOM_CODE_LENGTH";
  }

  if (!/^[A-Z0-9]+$/.test(normalizedRoomCode)) {
    return "ROOM_CODE_INVALID";
  }

  return null;
}

function validateVote(vote) {
  if (!VALID_VOTES.includes(vote)) {
    return "INVALID_VOTE";
  }

  return null;
}

function validateTopic(topic) {
  if (typeof topic !== "string") {
    return "TOPIC_INVALID";
  }

  if (topic.trim().length > 80) {
    return "TOPIC_TOO_LONG";
  }

  return null;
}

function getParticipantId(payload, connectionId) {
  const participantId = String(payload.participantId || "").trim();

  if (participantId) {
    return participantId.slice(0, 120);
  }

  return connectionId;
}

function createParticipant({ connectionId, participantId, name }) {
  return {
    socketId: connectionId,
    participantId,
    name: name.trim(),
    vote: null,
    joinedAt: Date.now(),
    disconnectedAt: null,
    reconnectTimeoutId: null
  };
}

function createRoom({ roomCode, masterConnectionId, masterParticipantId, masterName }) {
  const participant = createParticipant({
    connectionId: masterConnectionId,
    participantId: masterParticipantId,
    name: masterName
  });

  return {
    code: roomCode,
    topic: "",
    masterSocketId: masterConnectionId,
    masterParticipantId,
    participants: [participant],
    votesRevealed: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

function findParticipant(room, identifier) {
  return room.participants.find(
    (participant) =>
      participant.participantId === identifier ||
      participant.socketId === identifier
  );
}

function findParticipantByParticipantId(room, participantId) {
  return room.participants.find(
    (participant) => participant.participantId === participantId
  );
}

function findParticipantBySocketId(room, socketId) {
  return room.participants.find(
    (participant) => participant.socketId === socketId
  );
}

function isRoomMaster(connectionData, room) {
  if (!connectionData || !room) {
    return false;
  }

  return (
    room.masterParticipantId === connectionData.participantId ||
    room.masterSocketId === connectionData.connectionId
  );
}

function getVoteSummary(room) {
  const summary = {};

  for (const vote of VALID_VOTES) {
    summary[vote] = 0;
  }

  for (const participant of room.participants) {
    if (participant.vote) {
      summary[participant.vote] += 1;
    }
  }

  return summary;
}

function getPublicRoomState(room) {
  const participants = room.participants.map((participant) => ({
    participantId: participant.participantId,
    socketId: participant.socketId,
    name: participant.name,
    isMaster: participant.participantId === room.masterParticipantId,
    isConnected: !participant.disconnectedAt,
    hasVoted: Boolean(participant.vote),
    vote: room.votesRevealed ? participant.vote : null
  }));

  const votedCount = participants.filter(
    (participant) => participant.hasVoted
  ).length;

  return {
    code: room.code,
    topic: room.topic,
    votesRevealed: room.votesRevealed,
    voteSummary: room.votesRevealed ? getVoteSummary(room) : null,
    voteProgress: {
      votedCount,
      totalCount: participants.length
    },
    participants
  };
}

function clearReconnectTimeout(participant) {
  if (participant && participant.reconnectTimeoutId) {
    clearTimeout(participant.reconnectTimeoutId);
    participant.reconnectTimeoutId = null;
  }
}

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

export default {

  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/estimate-topic") {
      return handleEstimateTopic(request, env);
    }

    if (url.pathname === "/health") {
      return new Response("Space Scrum Worker is running.");
    }

    if (url.pathname === "/socket.io/socket.io.js") {
      return new Response(SOCKET_IO_COMPAT_SCRIPT, {
        headers: {
          "Content-Type": "application/javascript; charset=utf-8"
        }
      });
    }

    if (url.pathname === "/ws") {
      const roomObjectId = env.ROOMS.idFromName("global");
      const roomObject = env.ROOMS.get(roomObjectId);

      return roomObject.fetch(request);
    }

    return env.ASSETS.fetch(request);
  }
};

function extractAiText(aiData) {
  if (typeof aiData.output_text === "string") {
    return aiData.output_text;
  }

  const message = aiData.output?.find((item) => item.type === "message");
  const outputText = message?.content?.find(
    (contentItem) => contentItem.type === "output_text"
  );

  return outputText?.text || "AI cevap verdi ama metin okunamadı.";
}

function getSafeAiError(aiData) {
  return (
    aiData?.error?.message ||
    aiData?.message ||
    "AI isteği başarısız oldu."
  );
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

function getAzureDevOpsAuthHeader(env) {
  const rawAuthHeader = env.AZURE_DEVOPS_AUTH_HEADER || "";
  const trimmedAuthHeader = rawAuthHeader.trim();

  if (!trimmedAuthHeader.startsWith("Basic ")) {
    return trimmedAuthHeader;
  }

  const basicValue = trimmedAuthHeader
    .replace(/^Basic\s+/i, "")
    .replace(/\s+/g, "");

  return `Basic ${basicValue}`;
}

async function getAzureProjects(env) {
  const response = await fetch(
    "https://dev.azure.com/devops-sdx/_apis/projects?api-version=7.1",
    {
      method: "GET",
      headers: {
        Authorization: getAzureDevOpsAuthHeader(env),
        Accept: "application/json"
      }
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message || "Azure projects alınamadı.");
  }

  return Array.isArray(data.value) ? data.value : [];
}

async function getRecentWorkItemIdsForProject({
  env,
  projectName,
  sinceDate,
  top = 20
}) {
  const url = `https://dev.azure.com/devops-sdx/${encodeURIComponent(
    projectName
  )}/_apis/wit/wiql?api-version=7.1`;

  const query = `
    SELECT [System.Id]
    FROM WorkItems
    WHERE [System.TeamProject] = @project
    AND [System.ChangedDate] >= '${sinceDate}'
    ORDER BY [System.ChangedDate] DESC
  `;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: getAzureDevOpsAuthHeader(env),
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || `${projectName} projesinde WIQL sorgusu başarısız.`
    );
  }

  return Array.isArray(data.workItems)
    ? data.workItems.map((item) => item.id).slice(0, top)
    : [];
}

async function getWorkItemsByIds({ env, projectName, ids }) {
  if (!ids.length) {
    return [];
  }

  const url = `https://dev.azure.com/devops-sdx/${encodeURIComponent(
    projectName
  )}/_apis/wit/workitemsbatch?api-version=7.1`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: getAzureDevOpsAuthHeader(env),
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      ids,
      fields: [
        "System.Id",
        "System.Title",
        "System.WorkItemType",
        "System.State",
        "System.CreatedDate",
        "System.ChangedDate",
        "Microsoft.VSTS.Scheduling.StoryPoints",
        "Microsoft.VSTS.Scheduling.Effort",
        "Microsoft.VSTS.Scheduling.Size"
      ],
      errorPolicy: "Omit"
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || `${projectName} projesinde work item detayları alınamadı.`
    );
  }

  return Array.isArray(data.value) ? data.value : [];
}

function getDateMonthsAgo(monthCount) {
  const date = new Date();
  date.setMonth(date.getMonth() - monthCount);
  return date.toISOString().slice(0, 10);
}

const ESTIMATION_CARDS = ["XXS", "XS", "S", "M", "L", "XL", "?"];

async function handleEstimateTopic(request, env) {
  try {
    if (request.method !== "POST") {
      return jsonResponse(
        {
          ok: false,
          error: "Bu endpoint sadece POST isteği kabul eder."
        },
        405
      );
    }

    const body = await request.json();
    const topic = String(body.topic || "").trim();

    if (!topic) {
      return jsonResponse(
        {
          ok: false,
          error: "Topic başlığı boş olamaz."
        },
        400
      );
    }

    if (!env.AI_API_KEY || !env.AI_API_URL || !env.AI_MODEL) {
      return jsonResponse(
        {
          ok: false,
          error: "AI secret bilgileri eksik."
        },
        500
      );
    }

    if (!env.AZURE_DEVOPS_AUTH_HEADER) {
      return jsonResponse(
        {
          ok: false,
          error: "Azure DevOps auth bilgisi eksik."
        },
        500
      );
    }

    const sinceDate = getDateMonthsAgo(18);
    const historicalItems = await getHistoricalEstimatedWorkItems({
      env,
      sinceDate
    });

    if (historicalItems.length === 0) {
      return jsonResponse(
        {
          ok: false,
          error: "Son 18 ay içinde eforlanmış backlog item bulunamadı."
        },
        404
      );
    }

    const similarItems = selectSimilarHistoricalItems({
      topic,
      historicalItems,
      limit: 30
    });

    const aiResult = await getAiEstimateForTopic({
      env,
      topic,
      similarItems
    });

    return jsonResponse({
      ok: true,
      topic,
      sinceDate,
      analyzedItemCount: historicalItems.length,
      usedSimilarItemCount: similarItems.length,
      recommendedCard: aiResult.recommendedCard,
      confidence: aiResult.confidence,
      reason: aiResult.reason,
      similarTopics: aiResult.similarTopics
    });
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        error: "AI tahmin sırasında hata oluştu.",
        detail: error instanceof Error ? error.message : String(error)
      },
      500
    );
  }
}

async function getHistoricalEstimatedWorkItems({ env, sinceDate }) {
  const projects = await getAzureProjects(env);
  const allItems = [];

  for (const project of projects) {
    const workItemIds = await getRecentWorkItemIdsForProject({
      env,
      projectName: project.name,
      sinceDate,
      top: 75
    });

    if (workItemIds.length === 0) {
      continue;
    }

    const workItems = await getWorkItemsByIds({
      env,
      projectName: project.name,
      ids: workItemIds
    });

    for (const workItem of workItems) {
      const mappedItem = mapWorkItemToHistoricalItem({
        projectName: project.name,
        workItem
      });

      if (mappedItem) {
        allItems.push(mappedItem);
      }
    }
  }

  return allItems;
}

function mapWorkItemToHistoricalItem({ projectName, workItem }) {
  const fields = workItem.fields || {};
  const title = String(fields["System.Title"] || "").trim();

  if (!title) {
    return null;
  }

  const rawEffort =
    fields["Microsoft.VSTS.Scheduling.StoryPoints"] ??
    fields["Microsoft.VSTS.Scheduling.Effort"] ??
    fields["Microsoft.VSTS.Scheduling.Size"] ??
    null;

  const card = convertEffortToCard(rawEffort);

  if (!card || card === "?") {
    return null;
  }

  return {
    id: workItem.id,
    projectName,
    title,
    type: fields["System.WorkItemType"] || "",
    state: fields["System.State"] || "",
    changedDate: fields["System.ChangedDate"] || "",
    rawEffort,
    card
  };
}

function convertEffortToCard(rawEffort) {
  if (rawEffort === null || rawEffort === undefined || rawEffort === "") {
    return null;
  }

  const normalizedValue = String(rawEffort).trim().toUpperCase();

  if (ESTIMATION_CARDS.includes(normalizedValue)) {
    return normalizedValue;
  }

  const numericEffort = Number(rawEffort);

  if (Number.isNaN(numericEffort)) {
    return null;
  }

  if (numericEffort <= 1) {
    return "XXS";
  }

  if (numericEffort <= 2) {
    return "XS";
  }

  if (numericEffort <= 3) {
    return "S";
  }

  if (numericEffort <= 5) {
    return "M";
  }

  if (numericEffort <= 8) {
    return "L";
  }

  return "XL";
}

function selectSimilarHistoricalItems({ topic, historicalItems, limit }) {
  const scoredItems = historicalItems.map((item) => ({
    ...item,
    similarityScore: getTextSimilarityScore(topic, item.title)
  }));

  const sortedItems = scoredItems.sort((firstItem, secondItem) => {
    if (secondItem.similarityScore !== firstItem.similarityScore) {
      return secondItem.similarityScore - firstItem.similarityScore;
    }

    return new Date(secondItem.changedDate) - new Date(firstItem.changedDate);
  });

  const meaningfulMatches = sortedItems.filter(
    (item) => item.similarityScore > 0
  );

  const selectedItems =
    meaningfulMatches.length > 0 ? meaningfulMatches : sortedItems;

  return selectedItems.slice(0, limit);
}

function getTextSimilarityScore(firstText, secondText) {
  const firstWords = getSearchWords(firstText);
  const secondWords = getSearchWords(secondText);

  if (firstWords.length === 0 || secondWords.length === 0) {
    return 0;
  }

  let score = 0;

  for (const firstWord of firstWords) {
    if (secondWords.includes(firstWord)) {
      score += 3;
      continue;
    }

    if (secondWords.some((secondWord) => secondWord.includes(firstWord))) {
      score += 1;
    }
  }

  return score;
}

function getSearchWords(text) {
  return String(text)
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ğüşöçıİĞÜŞÖÇ]+/gi, " ")
    .split(" ")
    .map((word) => word.trim())
    .filter((word) => word.length >= 3);
}

async function getAiEstimateForTopic({ env, topic, similarItems }) {
  const aiResponse = await fetch(env.AI_API_URL.trim(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.AI_API_KEY.trim()}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.AI_MODEL.trim(),
      store: false,
      temperature: 0,
      top_p: 1,
      max_output_tokens: 700,
      input: [
        {
          role: "system",
          content:
            "You are an AI assistant for Scrum Poker effort estimation. " +
            "You must recommend exactly one card from this list: XXS, XS, S, M, L, XL, ?. " +
            "Use the historical backlog examples as context. " +
            "Return only valid JSON. Do not include markdown."
        },
        {
          role: "user",
          content: createAiEstimatePrompt({ topic, similarItems })
        }
      ]
    })
  });

  const responseText = await aiResponse.text();
  let aiData = null;

  try {
    aiData = JSON.parse(responseText);
  } catch {
    throw new Error("AI cevabı JSON formatında değil.");
  }

  if (!aiResponse.ok) {
    throw new Error(getSafeAiError(aiData));
  }

  const aiText = extractAiText(aiData);
  const parsedResult = parseAiEstimateJson(aiText);

  const recommendedCard = ESTIMATION_CARDS.includes(
    parsedResult.recommendedCard
  )
    ? parsedResult.recommendedCard
    : "?";

  return {
    recommendedCard,
    confidence: normalizeAiConfidence(parsedResult.confidence),
    reason:
      typeof parsedResult.reason === "string"
        ? parsedResult.reason
        : "AI geçmiş backlog verilerine göre bu kartı önerdi.",
    similarTopics: Array.isArray(parsedResult.similarTopics)
      ? parsedResult.similarTopics.slice(0, 5).map(String)
      : similarItems.slice(0, 5).map((item) => item.title)
  };
}

function createAiEstimatePrompt({ topic, similarItems }) {
  const examples = similarItems
    .slice(0, 30)
    .map(
      (item, index) =>
        `${index + 1}. Title: ${item.title}\n` +
        `   Project: ${item.projectName}\n` +
        `   Previous card: ${item.card}\n` +
        `   Work item type: ${item.type || "Unknown"}\n` +
        `   State: ${item.state || "Unknown"}`
    )
    .join("\n\n");

  return `
New topic:
${topic}

Historical estimated backlog examples from the last 18 months:
${examples}

Task:
Recommend the best Scrum Poker card for the new topic.

Allowed cards:
XXS, XS, S, M, L, XL, ?

Return only this JSON shape:
{
  "recommendedCard": "M",
  "confidence": "low | medium | high",
  "reason": "Short Turkish explanation.",
  "similarTopics": ["title 1", "title 2", "title 3"]
}
`;
}

function parseAiEstimateJson(aiText) {
  try {
    return JSON.parse(aiText);
  } catch {
    const jsonMatch = aiText.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      throw new Error("AI cevabı beklenen JSON formatında değil.");
    }

    return JSON.parse(jsonMatch[0]);
  }
}

function normalizeAiConfidence(confidence) {
  const normalizedConfidence = String(confidence || "")
    .trim()
    .toLowerCase();

  if (["low", "medium", "high"].includes(normalizedConfidence)) {
    return normalizedConfidence;
  }

  return "medium";
}