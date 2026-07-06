function isRoomMaster(socket, room) {
  return Boolean(room && room.masterSocketId === socket.id);
}

function findParticipantIndex(room, socketId) {
  return room.participants.findIndex(
    (participant) => participant.socketId === socketId
  );
}

function assignNewMasterIfNeeded(room, removedSocketId) {
  if (room.masterSocketId !== removedSocketId) {
    return;
  }

  const nextMaster = room.participants[0];

  room.masterSocketId = nextMaster ? nextMaster.socketId : null;
}

function clearSocketRoomData(socket) {
  socket.data.roomCode = null;
  socket.data.name = null;
}

function removeSocketFromRoom({
  socket,
  rooms,
  emitRoomState,
  reason = "unknown"
}) {
  const roomCode = socket.data.roomCode;

  if (!roomCode) {
    return null;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    clearSocketRoomData(socket);
    return null;
  }

  const participantIndex = findParticipantIndex(room, socket.id);

  if (participantIndex === -1) {
    socket.leave(roomCode);
    clearSocketRoomData(socket);
    return null;
  }

  const [removedParticipant] = room.participants.splice(participantIndex, 1);

  socket.leave(roomCode);

  if (room.participants.length === 0) {
    rooms.delete(roomCode);
    clearSocketRoomData(socket);

    return {
      roomCode,
      removedParticipant,
      roomDeleted: true,
      reason
    };
  }

  assignNewMasterIfNeeded(room, socket.id);

  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  clearSocketRoomData(socket);

  return {
    roomCode,
    removedParticipant,
    roomDeleted: false,
    reason
  };
}

module.exports = {
  isRoomMaster,
  removeSocketFromRoom
};