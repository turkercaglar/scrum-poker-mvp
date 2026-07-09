function findParticipant(room, identifier) {
  return room.participants.find(
    (participant) =>
      participant.participantId === identifier ||
      participant.socketId === identifier
  );
}

function findParticipantBySocketId(room, socketId) {
  return room.participants.find(
    (participant) => participant.socketId === socketId
  );
}

function findParticipantByParticipantId(room, participantId) {
  return room.participants.find(
    (participant) => participant.participantId === participantId
  );
}

function castVote(room, participantIdentifier, vote) {
  const participant = findParticipant(room, participantIdentifier);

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

function transferMaster(room, targetIdentifier) {
  const targetParticipant = findParticipant(room, targetIdentifier);

  if (!targetParticipant) {
    return null;
  }

  room.masterSocketId = targetParticipant.socketId;
  room.masterParticipantId = targetParticipant.participantId;
  room.updatedAt = Date.now();

  return targetParticipant;
}

module.exports = {
  findParticipant,
  findParticipantBySocketId,
  findParticipantByParticipantId,
  castVote,
  revealVotes,
  resetVotes,
  updateTopic,
  transferMaster
};