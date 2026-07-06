export function renderVoteSummaryComponent({
  room,
  votingCards,
  t,
  escapeHtml
}) {
  if (!room || !room.votesRevealed || !room.voteSummary) {
    return "";
  }

  const summary = room.voteSummary;

  const maxVoteCount = Math.max(
    ...votingCards.map((card) => summary[card] || 0)
  );

  const totalCount = room.voteProgress?.totalCount || 0;

  return `
    <div class="vote-summary">
      <div class="panel-heading vote-summary-heading">
        <h3>${t("voteSummary")}</h3>
      </div>

      <div class="vote-summary-list">
        ${votingCards.map((card) => {
          const count = summary[card] || 0;

          const percentage =
            totalCount > 0
              ? Math.round((count / totalCount) * 100)
              : 0;

          const isLeading = count > 0 && count === maxVoteCount;

          return `
            <div class="vote-summary-row ${isLeading ? "is-leading" : ""}">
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
  t,
  escapeHtml
}) {
  const topic = room?.topic || "";

  return `
    <section class="room-panel">
      <div class="panel-heading">
        <h3>${t("estimatedWork")}</h3>
      </div>

      <div class="topic-display">
        ${
          topic
            ? escapeHtml(topic)
            : `<span class="muted">${t("noTopicYet")}</span>`
        }
      </div>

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
    </section>
  `;
}

export function renderRoomOverviewComponent({
  room,
  currentUser,
  inviteLink,
  t,
  escapeHtml
}) {
  const participantCount = room?.participants?.length || 0;
  const votedCount = room?.voteProgress?.votedCount || 0;
  const totalCount = room?.voteProgress?.totalCount || 0;

  const votePercentage =
    totalCount > 0
      ? Math.round((votedCount / totalCount) * 100)
      : 0;

  return `
    <section class="side-panel">
      <div class="panel-heading">
        <h3>${t("roomOverview")}</h3>
      </div>

      ${
        currentUser.isMaster
          ? `
            <div class="invite-box">
              <label for="inviteLinkInput">${t("inviteLink")}</label>

              <div class="invite-row">
                <input
                  id="inviteLinkInput"
                  type="text"
                  value="${escapeHtml(inviteLink)}"
                  readonly
                />

                <button
                  id="copyInviteLinkButton"
                  type="button"
                >
                  ${t("copy")}
                </button>
              </div>
            </div>
          `
          : ""
      }

      <div class="room-meta">
        <div>
          <span>${t("participantCount")}</span>
          <strong>${participantCount}</strong>
        </div>

        <div>
          <span>${t("voteProgress")}</span>
          <strong>${votedCount} / ${totalCount}</strong>
        </div>
      </div>

      <div class="progress-card">
        <div class="progress-header">
          <span>${t("votesCompleted")}</span>
          <strong>${votePercentage}%</strong>
        </div>

        <div class="progress-track">
          <div
            class="progress-fill"
            style="width: ${votePercentage}%"
          ></div>
        </div>

        <div class="round-status">
          <span>${t("roundStatus")}</span>
          <strong>
            ${
              room.votesRevealed
                ? t("roundRevealed")
                : t("roundOpen")
            }
          </strong>
        </div>
      </div>

      <div class="info-box">
        ${t("voteHiddenInfo")}
      </div>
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
  room,
  currentUser,
  t,
  escapeHtml
}) {
  const roleLabel = currentUser.isMaster
    ? t("scrumMaster")
    : t("participant");

  return `
    <div class="room-dashboard-header">
      <span class="eyebrow">${t("sessionBoard")}</span>
      <h1>${t("appTitle")}</h1>
      <p>${roleLabel}</p>
    </div>

    <div class="room-banner">
      <div>
        <span>${t("roomCode")}</span>
        <strong>${escapeHtml(room.code)}</strong>
      </div>

      <span class="role-badge">
        ${roleLabel}
      </span>
    </div>
  `;
}