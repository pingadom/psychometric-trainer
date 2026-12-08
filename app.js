(function () {
  "use strict";

  const STORAGE_KEY = "cogbench_results_v1";
  const mainView = document.getElementById("mainView");
  const homeBtn = document.getElementById("homeBtn");
  const navDashboardBtn = document.getElementById("navDashboardBtn");
  const startBatteryBtn = document.getElementById("startBatteryBtn");

  let activeCleanup = null;
  let batteryQueue = null; // null or { index, results }

  function loadResults() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveResult(gameId, result) {
    const all = loadResults();
    const prev = all[gameId] || { plays: 0 };
    all[gameId] = {
      ...result,
      plays: (prev.plays || 0) + 1,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }

  function clearResults() {
    localStorage.removeItem(STORAGE_KEY);
    renderDashboard();
  }

  function teardownActive() {
    if (typeof activeCleanup === "function") {
      try {
        activeCleanup();
      } catch {
        // ignore cleanup errors
      }
      activeCleanup = null;
    }
  }

  function renderDashboard() {
    teardownActive();
    batteryQueue = null;
    const saved = loadResults();
    const games = window.PsychGames;
    const completedCount = games.filter((g) => saved[g.id]).length;
    const totalPlays = Object.values(saved).reduce((acc, item) => acc + (item.plays || 0), 0);

    mainView.innerHTML = `
      <section class="hero">
        <div>
          <h1>Game-Based Psychometric Practice</h1>
          <p>
            Train 12 core cognitive psychology paradigms used in modern pre-employment game assessments:
            risk calibration, response inhibition, selective attention, rule-switching, working memory,
            deductive logic, task-switching, effort allocation, N-back, executive planning, emotion recognition,
            and spinning-dial motor timing.
          </p>
        </div>
        <div class="actions-row" style="margin-top:0;">
          <button class="btn btn-primary btn-lg" id="heroBatteryBtn">Run Full ${games.length}-Game Battery</button>
          ${
            completedCount > 0
              ? `<button class="btn btn-ghost" id="resetDataBtn">Reset Progress</button>`
              : ""
          }
        </div>
      </section>

      <section class="stats-strip">
        <div class="stat-card">
          <div class="stat-label">Modules Completed</div>
          <div class="stat-value">${completedCount} / ${games.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Sessions</div>
          <div class="stat-value">${totalPlays}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Full Battery Time</div>
          <div class="stat-value">~20 min</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Storage</div>
          <div class="stat-value" style="font-size:16px;padding-top:4px;">Local Browser</div>
        </div>
      </section>

      <div class="section-header">
        <h2>Assessment Modules</h2>
        <span style="font-size:13px;color:var(--muted);">Click any module for focused practice</span>
      </div>

      <section class="game-grid">
        ${games
          .map((g) => {
            const rec = saved[g.id];
            return `
              <article class="game-card">
                <div class="game-card-top">
                  <span class="badge">${g.paradigm}</span>
                  ${rec ? `<span class="badge badge-done">Completed</span>` : `<span class="badge">${g.duration}</span>`}
                </div>
                <h3>${g.title}</h3>
                <p>${g.description}</p>
                <div class="game-card-meta">
                  <span>${g.trait}</span>
                  <span>${rec ? rec.scoreLabel : "Not played"}</span>
                </div>
                <button class="btn btn-primary" data-play="${g.id}">
                  ${rec ? "Practice Again" : "Start Module"}
                </button>
              </article>
            `;
          })
          .join("")}
      </section>
    `;

    mainView.querySelector("#heroBatteryBtn").onclick = startFullBattery;
    const resetBtn = mainView.querySelector("#resetDataBtn");
    if (resetBtn) {
      resetBtn.onclick = () => {
        if (confirm("Clear all locally saved practice results?")) {
          clearResults();
        }
      };
    }
    mainView.querySelectorAll("[data-play]").forEach((btn) => {
      btn.onclick = () => openGameIntro(btn.dataset.play);
    });
  }

  function startFullBattery() {
    batteryQueue = {
      index: 0,
      results: []
    };
    openGameIntro(window.PsychGames[0].id);
  }

  function openGameIntro(gameId) {
    teardownActive();
    const game = window.PsychGames.find((g) => g.id === gameId);
    if (!game) return renderDashboard();

    const batteryBanner = batteryQueue
      ? `<div class="progress-track"><div class="progress-fill" style="width:${Math.round(
          (batteryQueue.index / window.PsychGames.length) * 100
        )}%"></div></div>`
      : "";

    const stepTag = batteryQueue
      ? `<span class="badge">Battery ${batteryQueue.index + 1} of ${window.PsychGames.length}</span>`
      : `<span class="badge">${game.paradigm}</span>`;

    mainView.innerHTML = `
      <div class="stage-card">
        ${batteryBanner}
        <div class="stage-header">
          <div>
            <div class="stage-title">${game.title}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">Measures: ${game.trait} · ${game.duration}</div>
          </div>
          ${stepTag}
        </div>
        <div class="stage-body">
          <div class="instructions-box">
            <strong>How to play</strong>
            <ul>
              ${game.instructions.map((line) => `<li>${line}</li>`).join("")}
            </ul>
          </div>
          <div class="actions-row">
            <button class="btn btn-primary btn-lg" id="beginGameBtn">Begin Module</button>
            <button class="btn btn-ghost" id="cancelGameBtn">Back to Dashboard</button>
          </div>
        </div>
      </div>
    `;

    mainView.querySelector("#beginGameBtn").onclick = () => launchGame(game);
    mainView.querySelector("#cancelGameBtn").onclick = renderDashboard;
  }

  function launchGame(game) {
    teardownActive();
    const batteryBanner = batteryQueue
      ? `<div class="progress-track"><div class="progress-fill" style="width:${Math.round(
          (batteryQueue.index / window.PsychGames.length) * 100
        )}%"></div></div>`
      : "";

    mainView.innerHTML = `
      <div class="stage-card">
        ${batteryBanner}
        <div class="stage-header">
          <div class="stage-title">${game.title}</div>
          <div class="stage-hud" id="stageHud"></div>
          <button class="btn btn-ghost" id="exitGameBtn" style="padding:6px 11px;font-size:12px;">Exit</button>
        </div>
        <div class="stage-body" id="stageBody"></div>
      </div>
    `;

    const hudEl = mainView.querySelector("#stageHud");
    const bodyEl = mainView.querySelector("#stageBody");
    mainView.querySelector("#exitGameBtn").onclick = renderDashboard;

    activeCleanup = game.run(bodyEl, hudEl, (result) => {
      activeCleanup = null;
      saveResult(game.id, result);
      if (batteryQueue) {
        batteryQueue.results.push({ game, result });
      }
      renderGameResult(game, result);
    });
  }

  function renderGameResult(game, result) {
    const isBattery = Boolean(batteryQueue);
    const hasNext = isBattery && batteryQueue.index + 1 < window.PsychGames.length;

    mainView.innerHTML = `
      <div class="stage-card">
        <div class="stage-header">
          <div>
            <div class="stage-title">${game.title} — Complete</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">${game.paradigm} · ${game.trait}</div>
          </div>
          <span class="badge badge-done">${result.scoreLabel}</span>
        </div>
        <div class="stage-body">
          <div class="results-grid">
            ${result.metrics
              .map(
                (m) => `<div class="result-tile">
                  <div class="label">${m.label}</div>
                  <div class="val">${m.value}</div>
                </div>`
              )
              .join("")}
          </div>
          <div class="instructions-box" style="text-align:center;">
            ${result.summary}
          </div>
          <div class="actions-row">
            ${
              isBattery
                ? hasNext
                  ? `<button class="btn btn-primary btn-lg" id="nextBatteryBtn">Next Module →</button>`
                  : `<button class="btn btn-success btn-lg" id="finishBatteryBtn">View Full Battery Report</button>`
                : `<button class="btn btn-primary btn-lg" id="replayBtn">Play Again</button>`
            }
            <button class="btn btn-ghost" id="backDashBtn">Dashboard</button>
          </div>
        </div>
      </div>
    `;

    if (isBattery && hasNext) {
      mainView.querySelector("#nextBatteryBtn").onclick = () => {
        batteryQueue.index++;
        openGameIntro(window.PsychGames[batteryQueue.index].id);
      };
    } else if (isBattery && !hasNext) {
      mainView.querySelector("#finishBatteryBtn").onclick = renderBatterySummary;
    } else {
      mainView.querySelector("#replayBtn").onclick = () => launchGame(game);
    }
    mainView.querySelector("#backDashBtn").onclick = renderDashboard;
  }

  function renderBatterySummary() {
    const items = batteryQueue ? batteryQueue.results : [];
    batteryQueue = null;
    mainView.innerHTML = `
      <div class="stage-card" style="max-width:900px;">
        <div class="stage-header">
          <div>
            <div class="stage-title">Full Practice Battery — Summary Report</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">All ${items.length} modules completed</div>
          </div>
          <span class="badge badge-done">Battery Complete</span>
        </div>
        <div class="game-grid" style="margin-bottom:20px;">
          ${items
            .map(
              ({ game, result }) => `
                <div class="stat-card">
                  <div class="stat-label">${game.trait} (${game.title})</div>
                  <div class="stat-value" style="font-size:18px;margin-bottom:6px;">${result.scoreLabel}</div>
                  <div style="font-size:12px;color:var(--muted);line-height:1.45;">${result.summary}</div>
                </div>
              `
            )
            .join("")}
        </div>
        <div class="actions-row">
          <button class="btn btn-primary btn-lg" id="doneDashBtn">Return to Dashboard</button>
        </div>
      </div>
    `;
    mainView.querySelector("#doneDashBtn").onclick = renderDashboard;
  }

  homeBtn.onclick = renderDashboard;
  navDashboardBtn.onclick = renderDashboard;
  startBatteryBtn.onclick = startFullBattery;

  renderDashboard();
})();
