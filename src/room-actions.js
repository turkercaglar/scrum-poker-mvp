function findParticipant(room, socketId) {
  return room.participants.find(
    (participant) => participant.socketId === socketId
  );
}

function castVote(room, socketId, vote) {
  const participant = findParticipant(room, socketId);

  if (!participant) {
    return null;
  }

  participant.vote = vote;
  room.updatedAt = Date.now();

  return participant;
}

function revealVotes(room) {
  room.votesRevealed = true;
  room.updatedAt = Date.now();
}

function resetVotes(room) {
  room.participants.forEach((participant) => {
    participant.vote = null;
  });

  room.votesRevealed = false;
  room.updatedAt = Date.now();
}

function updateTopic(room, topic) {
  room.topic = topic.trim();
  room.updatedAt = Date.now();
}

function transferMaster(room, targetSocketId) {
  const targetParticipant = findParticipant(room, targetSocketId);

  if (!targetParticipant) {
    return null;
  }

  room.masterSocketId = targetParticipant.socketId;
  room.updatedAt = Date.now();

  return targetParticipant;
}

module.exports = {
  findParticipant,
  castVote,
  revealVotes,
  resetVotes,
  updateTopic,
  transferMaster
};