const { VALID_VOTES } = require("./constants");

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

function isParticipantMaster(room, participant) {
  if (room.masterParticipantId) {
    return participant.participantId === room.masterParticipantId;
  }

  return participant.socketId === room.masterSocketId;
}

function getPublicRoomState(room) {
  const participants = room.participants.map((participant) => ({
    participantId: participant.participantId,
    socketId: participant.socketId,
    name: participant.name,
    isMaster: isParticipantMaster(room, participant),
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

module.exports = {
  getVoteSummary,
  getPublicRoomState
};