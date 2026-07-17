export function renderVoteSummaryComponent({
  room,
  votingCards,
  aiRecommendedCard = "",
  t,
  escapeHtml
}) {
  if (!room || !room.votesRevealed || !room.voteSummary) {
    return "";
  }

  const summary = room.voteSummary;
  const aiCard = votingCards.includes(aiRecommendedCard)
    ? aiRecommendedCard
    : "";

  const summaryWithAiVote = {
    ...summary
  };

if (aiCard) {
  summaryWithAiVote[aiCard] = (summaryWithAiVote[aiCard] || 0) + 1;
}

  const maxVoteCount = Math.max(
    ...votingCards.map((card) => summaryWithAiVote[card] || 0)
  );

  const totalCount = votingCards.reduce(
    (sum, card) => sum + (summaryWithAiVote[card] || 0),
    0
  );

  return `
    <div class="vote-summary">
      <div class="panel-heading vote-summary-heading">
        <h3>${t("voteSummary")}</h3>
      </div>

      <div class="vote-summary-list">
        ${votingCards.map((card) => {
          const count = summaryWithAiVote[card] || 0;

          const percentage =
            totalCount > 0
              ? Math.round((count / totalCount) * 100)
              : 0;

          const isLeading = count > 0 && count === maxVoteCount;
          const isAiRecommendedCard = aiCard === card;

          return `
            <div class="vote-summary-row ${isLeading ? "is-leading" : ""} ${
              isAiRecommendedCard ? "is-ai-recommended" : ""
            }">
              <span class="vote-summary-label">
                ${escapeHtml(card)}
              </span>

              <div class="vote-summary-bar">
                <div
                  class="vote-summary-bar-fill"
                  style="width: ${percentage}%"
                ></div>
              </div>

              <span class="vote-summary-count">
                ${count}
              </span>

              ${
                isAiRecommendedCard
                  ? `<span class="ai-vote-badge">${t("aiRecommendedBadge")}</span>`
                  : ""
              }

            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

export function renderParticipantListComponent({
  room,
  currentUser,
  language,
  t,
  escapeHtml,
  getParticipantInitials
}) {
  if (!room || !Array.isArray(room.participants)) {
    return "";
  }

  return room.participants.map((participant) => {
    const isCurrentUser = participant.socketId === currentUser.socketId;
    const participantInitials = getParticipantInitials(
      participant.name,
      language
    );

    const voteStatus = room.votesRevealed
      ? `${t("vote")}: ${participant.vote || t("noVote")}`
      : participant.hasVoted
        ? t("voteUsed")
        : t("waitingForVote");

    const canTransferMaster =
      currentUser.isMaster && !participant.isMaster;

    return `
      <li class="${isCurrentUser ? "current-user" : ""}">
        <div class="participant-main">
          <div class="participant-avatar">
            ${escapeHtml(participantInitials)}
          </div>

          <div class="participant-info">
            <div class="participant-name">
              <strong>${escapeHtml(participant.name)}</strong>
              ${isCurrentUser ? `<small>${t("you")}</small>` : ""}
            </div>

            <span class="vote-status">
              ${escapeHtml(voteStatus)}
            </span>
          </div>

          <div class="participant-role-actions">
            ${
              participant.isMaster
                ? `<span class="master-label">${t("scrumMaster")}</span>`
                : `<span class="participant-label">${t("participant")}</span>`
            }

            ${
              canTransferMaster
                ? `
                  <button
                    class="transfer-master-button"
                    type="button"
                    data-target-socket-id="${escapeHtml(participant.socketId)}"
                  >
                    ${t("makeMaster")}
                  </button>
                `
                : ""
            }
          </div>
        </div>
      </li>
    `;
  }).join("");
}

export function renderVotingCardsComponent({
  votingCards,
  selectedVote,
  votesRevealed,
  escapeHtml
}) {
  return `
    <div class="vote-grid">
      ${votingCards.map((card) => {
        const isSelected = selectedVote === card;

        return `
          <button
            class="vote-card ${isSelected ? "selected" : ""} ${
              card === "?" ? "special-card" : ""
            }"
            type="button"
            data-vote="${escapeHtml(card)}"
            ${votesRevealed ? "disabled" : ""}
          >
            <span class="card-corner top-left">${escapeHtml(card)}</span>

            <span class="card-center-wrap">
              <span class="card-center">${escapeHtml(card)}</span>
              <span class="card-subtitle">SP</span>
            </span>

            <span class="card-corner bottom-right">${escapeHtml(card)}</span>
          </button>
        `;
      }).join("")}
    </div>
  `;
}

export function renderVotingStatusComponent({
  selectedVote,
  votesRevealed,
  isMaster,
  t,
  escapeHtml
}) {
  return `
    ${
      selectedVote
        ? `
          <div class="selected-vote-info">
            ${t("selectedCard")} <strong>${escapeHtml(selectedVote)}</strong>
            <br />
            <span class="muted">
              ${
                votesRevealed
                  ? t("voteRevealedInfo")
                  : t("voteHiddenInfo")
              }
            </span>
          </div>
        `
        : `
          <div class="selected-vote-info muted">
            ${t("noCardSelected")}
          </div>
        `
    }

    ${
      isMaster
        ? `
          <div class="master-controls">
            <button
              id="revealVotesButton"
              class="reveal-button"
              type="button"
            >
              ${t("revealVotes")}
            </button>

            <button
              id="resetVotesButton"
              class="reset-button"
              type="button"
            >
              ${t("resetVotes")}
            </button>
          </div>
        `
        : ""
    }
  `;
}

export function renderTopicPanelComponent({
  room,
  isMaster,
  t,
  escapeHtml
}) {
  const topic = room?.topic || "";

  return `
    <section class="room-panel">
      <div class="panel-heading">
        <h3>${t("estimatedWork")}</h3>
      </div>

      <div class="current-topic-card">
        <span class="topic-section-label">
          ${t("currentTopicLabel")}
        </span>

        <div class="topic-display is-readonly">
          ${
            topic
              ? escapeHtml(topic)
              : `<span class="muted">${t("noTopicYet")}</span>`
          }
        </div>
      </div>

      ${
        isMaster
          ? `
           <div class="topic-edit-area">
            <label class="topic-section-label" for="topicInput">
              ${t("editTopicLabel")}
            </label>

            <div class="topic-form">
              <input
                id="topicInput"
                type="text"
                maxlength="80"
                placeholder="${t("topicPlaceholder")}"
                value="${escapeHtml(topic)}"
              />

              <button
                id="updateTopicButton"
                type="button"
              >
                ${t("update")}
              </button>
            </div>
          </div>
          `
          : `
            <p class="topic-readonly-note">
              ${t("topicOnlyMasterCanUpdate")}
          </p>
        `
      }
    </section>
  `;
}

export function renderRoomOverviewComponent({
  room,
  isOpen,
  inviteLink,
  t,
  escapeHtml
}) {
  if (!room) {
    return "";
  }

  const toggleIcon = isOpen ? "−" : "+";
  const votedCount = room.voteProgress?.votedCount || 0;
  const totalCount = room.voteProgress?.totalCount || room.participants.length;

  return `
    <section class="side-panel room-overview-panel ${
      isOpen ? "is-open" : "is-collapsed"
    }">
      <button
        id="roomOverviewToggleButton"
        class="room-overview-toggle"
        type="button"
        aria-expanded="${isOpen ? "true" : "false"}"
      >
        <strong>${t("roomOverviewTitle")}</strong>

        <span class="room-overview-toggle-icon">${toggleIcon}</span>
      </button>

      ${
        isOpen
          ? `
            <div class="room-overview-content">
              <div class="overview-item">
                <span>${t("roomCode")}</span>
                <strong class="room-code-inline">${escapeHtml(room.code)}</strong>
              </div>

              <div class="overview-item">
                <span>${t("participants")}</span>
                <strong>${room.participants.length}</strong>
              </div>

              <div class="overview-item">
                <span>${t("voted")}</span>
                <strong>${votedCount}/${totalCount}</strong>
              </div>

              <div class="overview-item">
                <span>${t("status")}</span>
                <strong>
                  ${room.votesRevealed ? t("revealed") : t("voting")}
                </strong>
              </div>

              <div class="invite-box">
                <span>${t("inviteLink")}</span>

                <div class="invite-link-row">
                  <input
                    class="invite-link-input"
                    type="text"
                    value="${escapeHtml(inviteLink)}"
                    readonly
                    aria-label="${t("inviteLink")}"
                  />

                  <button
                    id="copyInviteLinkButton"
                    class="copy-invite-button"
                    type="button"
                    data-invite-link="${escapeHtml(inviteLink)}"
                  >
                    ${t("copyInviteLink")}
                  </button>
                </div>
              </div>
            </div>
          `
          : ""
      }
    </section>
  `;
}

export function renderTeamPanelComponent({
  participantListHtml,
  t
}) {
  return `
    <section class="side-panel team-panel">
      <div class="panel-heading">
        <h3>${t("teamPanel")}</h3>
      </div>

      <ul class="participant-list">
        ${participantListHtml}
      </ul>

      <button
        id="leaveRoomButton"
        class="leave-button"
        type="button"
      >
        ${t("leaveRoom")}
      </button>
    </section>
  `;
}

export function renderRoomHeaderComponent({
  currentUser,
  t
}) {
  const roleLabel = currentUser.isMaster
    ? t("scrumMaster")
    : t("participant");

  return `
    <div class="room-dashboard-header">
      <h1>${t("appTitle")}</h1>
      <p>${roleLabel}</p>
    </div>
  `;
}