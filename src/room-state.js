const { VALID_VOTES } = require("./constants");

function getVoteSummary(room) {
  const summary = {};

  for (const vote of VALID_VOTES) {
    summary[vote] = 0;
  }

  for (const participant of room.participants.values()) {
    if (participant.vote) {
      summary[participant.vote] += 1;
    }
  }

  return summary;
}

function getPublicRoomState(room) {
  const participants = Array.from(room.participants.values()).map(
    (participant) => ({
      socketId: participant.socketId,
      name: participant.name,
      isMaster: participant.socketId === room.masterSocketId,
      hasVoted: Boolean(participant.vote),
      vote: room.votesRevealed ? participant.vote : null
    })
  );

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