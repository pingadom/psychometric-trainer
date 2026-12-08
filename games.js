(function () {
  "use strict";

  const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const shuffle = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  /* =========================================================================
   * 1. BALLOON RISK (BART)
   * ========================================================================= */
  function runBalloon(container, hudEl, onComplete) {
    const TOTAL = 15;
    let index = 0;
    let pumps = 0;
    let threshold = randInt(2, 16);
    let banked = 0;
    let poppedCount = 0;
    let locked = false;
    const unpoppedPumps = [];
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Balloon <strong>${Math.min(index + 1, TOTAL)}/${TOTAL}</strong></span>
        <span>Banked <strong>${banked}</strong></span>
        <span>Popped <strong>${poppedCount}</strong></span>`;
    }

    function render(statusText = "", statusClass = "") {
      updateHud();
      const size = Math.min(185, 76 + pumps * 8);
      const isPopped = statusClass === "feedback-err";
      container.innerHTML = `
        <div class="balloon-arena">
          <div class="balloon ${isPopped ? "popped" : ""}" style="width:${size}px;height:${Math.round(size * 1.12)}px;">
            ${isPopped ? "POP!" : `+${pumps * 10}`}
          </div>
        </div>
        <div class="feedback-banner ${statusClass}">${statusText}</div>
        <div class="actions-row">
          <button class="btn btn-primary btn-lg" id="pumpBtn" ${locked ? "disabled" : ""}>Pump (+10) [Space]</button>
          <button class="btn btn-success btn-lg" id="bankBtn" ${locked || pumps === 0 ? "disabled" : ""}>Bank (+${pumps * 10}) [Enter]</button>
        </div>
      `;
      container.querySelector("#pumpBtn").onclick = handlePump;
      container.querySelector("#bankBtn").onclick = handleBank;
    }

    function nextBalloon() {
      index++;
      if (index >= TOTAL) {
        cleanup();
        const adjAvg = unpoppedPumps.length ? mean(unpoppedPumps) : 0;
        const popRate = Math.round((poppedCount / TOTAL) * 100);
        onComplete({
          scoreLabel: `${banked} pts`,
          primaryMetric: banked,
          metrics: [
            { label: "Total Banked", value: `${banked} pts` },
            { label: "Avg Pumps (Safe)", value: adjAvg.toFixed(1) },
            { label: "Pop Rate", value: `${popRate}%` },
            { label: "Safe Balloons", value: `${TOTAL - poppedCount}/${TOTAL}` }
          ],
          summary:
            adjAvg < 5
              ? "Conservative risk profile — prioritized guaranteed gains over higher variance."
              : adjAvg > 9.5
              ? "High risk appetite — pushed balloons aggressively toward the burst limit."
              : "Balanced risk calibration — near the theoretical expected-value sweet spot."
        });
        return;
      }
      pumps = 0;
      threshold = randInt(2, 16);
      locked = false;
      render();
    }

    function handlePump() {
      if (locked) return;
      pumps++;
      if (pumps >= threshold) {
        locked = true;
        poppedCount++;
        render("Burst! Unbanked points lost.", "feedback-err");
        timers.push(setTimeout(nextBalloon, 750));
      } else {
        render(`Current balloon value: ${pumps * 10} pts`);
      }
    }

    function handleBank() {
      if (locked || pumps === 0) return;
      locked = true;
      banked += pumps * 10;
      unpoppedPumps.push(pumps);
      render(`Banked +${pumps * 10} pts!`, "feedback-ok");
      timers.push(setTimeout(nextBalloon, 520));
    }

    function onKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        handlePump();
      } else if (e.code === "Enter") {
        e.preventDefault();
        handleBank();
      }
    }

    window.addEventListener("keydown", onKey);
    render("Press Space to pump, Enter to bank.");

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 2. IMPULSE CONTROL (GO / NO-GO)
   * ========================================================================= */
  function runGoNoGo(container, hudEl, onComplete) {
    const TOTAL = 28;
    const trials = shuffle([
      ...Array(21).fill("GO"),
      ...Array(7).fill("NOGO")
    ]);
    let idx = 0;
    let active = false;
    let responded = false;
    let stimStart = 0;
    let hits = 0;
    let misses = 0;
    let falseAlarms = 0;
    let correctRejects = 0;
    const goRTs = [];
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Trial <strong>${Math.min(idx + 1, TOTAL)}/${TOTAL}</strong></span>
        <span>Hits <strong>${hits}</strong></span>
        <span>False Alarms <strong>${falseAlarms}</strong></span>`;
    }

    function renderBox(state, feedback = "", fbClass = "") {
      updateHud();
      let cls = "";
      let symbol = "•";
      if (state === "GO") {
        cls = "stimulus-go";
        symbol = "●";
      } else if (state === "NOGO") {
        cls = "stimulus-nogo";
        symbol = "✕";
      }
      container.innerHTML = `
        <div class="stimulus-box ${cls}" id="stimBox" role="button">${symbol}</div>
        <div class="feedback-banner ${fbClass}">${feedback}</div>
        <div style="font-size:13px;color:var(--muted);">Press <span class="kbd">Space</span> or tap the box on green <strong>●</strong>. Do nothing on red <strong>✕</strong>.</div>
      `;
      container.querySelector("#stimBox").onclick = handlePress;
    }

    function handlePress() {
      if (!active || responded) return;
      responded = true;
      const rt = Math.round(performance.now() - stimStart);
      if (trials[idx] === "GO") {
        hits++;
        goRTs.push(rt);
        renderBox("WAIT", `Hit! ${rt} ms`, "feedback-ok");
      } else {
        falseAlarms++;
        renderBox("WAIT", "False alarm! Withhold on red ✕", "feedback-err");
      }
    }

    function nextTrial() {
      if (idx >= TOTAL) {
        cleanup();
        const totalAcc = Math.round(((hits + correctRejects) / TOTAL) * 100);
        const avgRt = Math.round(mean(goRTs));
        onComplete({
          scoreLabel: `${totalAcc}% · ${avgRt || "-"}ms`,
          primaryMetric: totalAcc,
          metrics: [
            { label: "Overall Accuracy", value: `${totalAcc}%` },
            { label: "Mean Go RT", value: `${avgRt || "-"} ms` },
            { label: "Commission Errors", value: `${falseAlarms}/7` },
            { label: "Omission Misses", value: `${misses}/21` }
          ],
          summary:
            falseAlarms === 0 && totalAcc >= 90
              ? "Strong response inhibition — fast reactions without impulsive false alarms."
              : falseAlarms >= 3
              ? "Fast trigger bias — work on pausing briefly to verify before pressing."
              : "Solid balance between response speed and impulse control."
        });
        return;
      }

      active = false;
      responded = false;
      renderBox("WAIT", "Get ready...");
      const isi = randInt(480, 900);
      timers.push(
        setTimeout(() => {
          active = true;
          stimStart = performance.now();
          renderBox(trials[idx], "");
          timers.push(
            setTimeout(() => {
              active = false;
              if (!responded) {
                if (trials[idx] === "GO") {
                  misses++;
                  renderBox("WAIT", "Missed!", "feedback-warn");
                } else {
                  correctRejects++;
                  renderBox("WAIT", "Good hold", "feedback-ok");
                }
              }
              idx++;
              timers.push(setTimeout(nextTrial, 320));
            }, 820)
          );
        }, isi)
      );
    }

    function onKey(e) {
      if (e.code === "Space") {
        e.preventDefault();
        handlePress();
      }
    }

    window.addEventListener("keydown", onKey);
    nextTrial();

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 3. DIRECTION FOCUS (ERIKSEN FLANKER)
   * ========================================================================= */
  function runFlanker(container, hudEl, onComplete) {
    const TOTAL = 28;
    const patterns = [
      { str: "<<<<<", dir: "L", congruent: true },
      { str: ">>>>>", dir: "R", congruent: true },
      { str: ">><>>", dir: "L", congruent: false },
      { str: "<<><<", dir: "R", congruent: false }
    ];
    const trials = shuffle(
      Array.from({ length: TOTAL }, (_, i) => patterns[i % patterns.length])
    );

    let idx = 0;
    let locked = false;
    let start = 0;
    let correct = 0;
    const congRT = [];
    const incongRT = [];
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Trial <strong>${Math.min(idx + 1, TOTAL)}/${TOTAL}</strong></span>
        <span>Correct <strong>${correct}</strong></span>`;
    }

    function render(feedback = "", fbClass = "") {
      updateHud();
      const t = trials[idx];
      container.innerHTML = `
        <div class="flanker-row">${t.str.replace(/</g, "←").replace(/>/g, "→")}</div>
        <div class="feedback-banner ${fbClass}">${feedback}</div>
        <div class="actions-row">
          <button class="btn btn-lg" id="leftBtn">← Left [A / ←]</button>
          <button class="btn btn-lg" id="rightBtn">Right → [D / →]</button>
        </div>
      `;
      container.querySelector("#leftBtn").onclick = () => answer("L");
      container.querySelector("#rightBtn").onclick = () => answer("R");
      start = performance.now();
    }

    function answer(dir) {
      if (locked) return;
      locked = true;
      const rt = Math.round(performance.now() - start);
      const t = trials[idx];
      const ok = dir === t.dir;
      if (ok) {
        correct++;
        (t.congruent ? congRT : incongRT).push(rt);
      }
      idx++;
      if (idx >= TOTAL) {
        cleanup();
        const acc = Math.round((correct / TOTAL) * 100);
        const avgCong = Math.round(mean(congRT));
        const avgIncong = Math.round(mean(incongRT));
        const cost = avgIncong - avgCong;
        onComplete({
          scoreLabel: `${acc}% · +${Math.max(0, cost)}ms cost`,
          primaryMetric: acc,
          metrics: [
            { label: "Accuracy", value: `${acc}%` },
            { label: "Congruent RT", value: `${avgCong || "-"} ms` },
            { label: "Incongruent RT", value: `${avgIncong || "-"} ms` },
            { label: "Interference Cost", value: `${cost >= 0 ? "+" : ""}${cost} ms` }
          ],
          summary:
            acc >= 92 && cost < 80
              ? "High selective attention — minimal slowdown from distracting flanker arrows."
              : "Noticeable flanker interference — keep eyes anchored on the exact center position."
        });
        return;
      }
      const msg = ok ? `Correct (${rt} ms)` : "Wrong direction";
      const cls = ok ? "feedback-ok" : "feedback-err";
      container.querySelector(".feedback-banner").className = `feedback-banner ${cls}`;
      container.querySelector(".feedback-banner").textContent = msg;
      timers.push(
        setTimeout(() => {
          locked = false;
          render();
        }, 260)
      );
    }

    function onKey(e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        answer("L");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        answer("R");
      }
    }

    window.addEventListener("keydown", onKey);
    render("Match the CENTER arrow only.");

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 4. RULE SWITCHER (WISCONSIN CARD SORTING)
   * ========================================================================= */
  function runRuleSwitch(container, hudEl, onComplete) {
    const TOTAL = 24;
    const RULES = ["color", "shape", "count"];
    const COLORS = [
      { name: "red", hex: "#f87171" },
      { name: "blue", hex: "#60a5fa" },
      { name: "green", hex: "#4ade80" },
      { name: "amber", hex: "#fbbf24" }
    ];
    const SHAPES = ["●", "▲", "■", "◆"];
    const DECK = [
      { color: 0, shape: 0, count: 1 },
      { color: 1, shape: 1, count: 2 },
      { color: 2, shape: 2, count: 3 },
      { color: 3, shape: 3, count: 4 }
    ];

    let ruleIdx = randInt(0, 2);
    let prevRuleIdx = null;
    let streak = 0;
    let shifts = 0;
    let idx = 0;
    let correct = 0;
    let perseverative = 0;
    let target = genTarget();
    let locked = false;
    const timers = [];

    function genTarget() {
      // Ensure the target matches different deck cards along color, shape, and count
      const perm = shuffle([0, 1, 2, 3]);
      return { color: perm[0], shape: perm[1], count: perm[2] + 1 };
    }

    function renderCardHtml(card, extraClass = "", dataIdx = "") {
      const col = COLORS[card.color].hex;
      const sym = SHAPES[card.shape];
      const icons = Array(card.count).fill(sym).join(" ");
      return `<div class="sort-card ${extraClass}" ${dataIdx !== "" ? `data-idx="${dataIdx}"` : ""}>
        <div class="shape-row" style="color:${col};">${icons}</div>
        ${dataIdx !== "" ? `<span class="kbd">${Number(dataIdx) + 1}</span>` : `<span class="badge">TARGET</span>`}
      </div>`;
    }

    function updateHud() {
      hudEl.innerHTML = `<span>Card <strong>${Math.min(idx + 1, TOTAL)}/${TOTAL}</strong></span>
        <span>Correct <strong>${correct}</strong></span>
        <span>Rule Shifts <strong>${shifts}</strong></span>`;
    }

    function render(feedback = "Match the target card to one of the 4 decks. Discover the hidden rule.", fbClass = "") {
      updateHud();
      container.innerHTML = `
        <div class="card-row">
          ${DECK.map((c, i) => renderCardHtml(c, "", i)).join("")}
        </div>
        <div style="margin:4px 0;">
          ${renderCardHtml(target, "target-card")}
        </div>
        <div class="feedback-banner ${fbClass}">${feedback}</div>
      `;
      container.querySelectorAll("[data-idx]").forEach((el) => {
        el.onclick = () => pick(Number(el.dataset.idx));
      });
    }

    function matchesRule(deckCard, tCard, rule) {
      if (rule === "color") return deckCard.color === tCard.color;
      if (rule === "shape") return deckCard.shape === tCard.shape;
      return deckCard.count === tCard.count;
    }

    function pick(deckIdx) {
      if (locked) return;
      locked = true;
      const rule = RULES[ruleIdx];
      const ok = matchesRule(DECK[deckIdx], target, rule);

      if (ok) {
        correct++;
        streak++;
        if (streak >= 6) {
          prevRuleIdx = ruleIdx;
          ruleIdx = (ruleIdx + 1) % RULES.length;
          streak = 0;
          shifts++;
        }
      } else {
        streak = 0;
        if (prevRuleIdx !== null && matchesRule(DECK[deckIdx], target, RULES[prevRuleIdx])) {
          perseverative++;
        }
      }

      idx++;
      if (idx >= TOTAL) {
        cleanup();
        const acc = Math.round((correct / TOTAL) * 100);
        onComplete({
          scoreLabel: `${acc}% · ${shifts} shifts`,
          primaryMetric: acc,
          metrics: [
            { label: "Accuracy", value: `${acc}%` },
            { label: "Rule Shifts Cleared", value: `${shifts}` },
            { label: "Perseverative Errors", value: `${perseverative}` },
            { label: "Total Correct", value: `${correct}/${TOTAL}` }
          ],
          summary:
            perseverative <= 1 && shifts >= 2
              ? "High cognitive flexibility — quickly abandoned outdated rules after negative feedback."
              : "Watch for sudden rule shifts: after a streak of greens, a single red means the sorting dimension changed."
        });
        return;
      }

      render(ok ? "Correct match!" : "Incorrect — try another rule.", ok ? "feedback-ok" : "feedback-err");
      timers.push(
        setTimeout(() => {
          target = genTarget();
          locked = false;
          render("", "");
        }, 420)
      );
    }

    function onKey(e) {
      if (["1", "2", "3", "4"].includes(e.key)) {
        pick(Number(e.key) - 1);
      }
    }

    window.addEventListener("keydown", onKey);
    render();

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 5. SEQUENCE MEMORY (CORSI GRID)
   * ========================================================================= */
  function runCorsi(container, hudEl, onComplete) {
    let span = 3;
    let maxSpan = 0;
    let cleared = 0;
    let lives = 2;
    let sequence = [];
    let userInput = [];
    let phase = "show"; // show | input
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Span <strong>${span}</strong></span>
        <span>Cleared <strong>${cleared}</strong></span>
        <span>Lives <strong>${"♥".repeat(lives)}${"♡".repeat(2 - lives)}</strong></span>`;
    }

    function renderGrid(statusText, statusClass = "") {
      updateHud();
      container.innerHTML = `
        <div class="corsi-grid" id="corsiGrid">
          ${Array.from({ length: 16 }, (_, i) => `<div class="corsi-cell" data-cell="${i}"></div>`).join("")}
        </div>
        <div class="feedback-banner ${statusClass}">${statusText}</div>
      `;
      container.querySelectorAll(".corsi-cell").forEach((cell) => {
        cell.onclick = () => onCellClick(Number(cell.dataset.cell), cell);
      });
    }

    function startRound() {
      phase = "show";
      userInput = [];
      sequence = shuffle(Array.from({ length: 16 }, (_, i) => i)).slice(0, span);
      renderGrid(`Watch carefully (${span} tiles)...`);

      sequence.forEach((cellIdx, step) => {
        timers.push(
          setTimeout(() => {
            const el = container.querySelector(`[data-cell="${cellIdx}"]`);
            if (el) el.classList.add("lit");
          }, 500 + step * 680)
        );
        timers.push(
          setTimeout(() => {
            const el = container.querySelector(`[data-cell="${cellIdx}"]`);
            if (el) el.classList.remove("lit");
          }, 500 + step * 680 + 440)
        );
      });

      timers.push(
        setTimeout(() => {
          phase = "input";
          const fb = container.querySelector(".feedback-banner");
          if (fb) fb.textContent = `Your turn — click the ${span} tiles in order.`;
        }, 500 + sequence.length * 680 + 80)
      );
    }

    function finish() {
      cleanup();
      onComplete({
        scoreLabel: `Span ${maxSpan}`,
        primaryMetric: maxSpan,
        metrics: [
          { label: "Max Span", value: `${maxSpan} tiles` },
          { label: "Rounds Cleared", value: `${cleared}` },
          { label: "Peak Difficulty", value: `${span} tiles` }
        ],
        summary:
          maxSpan >= 7
            ? "Strong visuospatial working memory span."
            : maxSpan >= 5
            ? "Solid average working memory span — chunking spatial patterns into shapes helps push to 7+."
            : "Try mentally tracing a continuous path or grouping tiles into pairs."
      });
    }

    function onCellClick(idx, el) {
      if (phase !== "input") return;
      const expected = sequence[userInput.length];
      if (idx === expected) {
        el.classList.add("clicked-ok");
        userInput.push(idx);
        if (userInput.length === sequence.length) {
          phase = "show";
          cleared++;
          maxSpan = Math.max(maxSpan, span);
          const fb = container.querySelector(".feedback-banner");
          if (fb) {
            fb.className = "feedback-banner feedback-ok";
            fb.textContent = "Sequence matched!";
          }
          if (span >= 9) {
            timers.push(setTimeout(finish, 700));
          } else {
            span++;
            timers.push(setTimeout(startRound, 750));
          }
        }
      } else {
        phase = "show";
        el.classList.add("clicked-err");
        lives--;
        const fb = container.querySelector(".feedback-banner");
        if (fb) {
          fb.className = "feedback-banner feedback-err";
          fb.textContent = lives > 0 ? "Wrong tile! Retrying same span..." : "Out of lives!";
        }
        if (lives <= 0) {
          timers.push(setTimeout(finish, 850));
        } else {
          timers.push(setTimeout(startRound, 950));
        }
      }
    }

    startRound();

    function cleanup() {
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 6. LOCK CRACKER (DEDUCTIVE LOGIC / MASTERMIND)
   * ========================================================================= */
  function runLockCracker(container, hudEl, onComplete) {
    const PUZZLES = 2;
    const MAX_TRIES = 7;
    let puzzleNum = 0;
    let secret = genSecret();
    let history = [];
    let solved = 0;
    let totalAttemptsUsed = 0;
    const timers = [];

    function genSecret() {
      return shuffle([1, 2, 3, 4, 5, 6]).slice(0, 4);
    }

    function scoreGuess(guess, code) {
      let exact = 0;
      let near = 0;
      for (let i = 0; i < 4; i++) {
        if (guess[i] === code[i]) exact++;
        else if (code.includes(guess[i])) near++;
      }
      return { exact, near };
    }

    function updateHud() {
      hudEl.innerHTML = `<span>Lock <strong>${puzzleNum + 1}/${PUZZLES}</strong></span>
        <span>Attempts <strong>${history.length}/${MAX_TRIES}</strong></span>
        <span>Solved <strong>${solved}</strong></span>`;
    }

    function render(feedback = "Deduce the 4 unique digits (1–6). Green = exact spot, Amber = wrong spot.", fbClass = "") {
      updateHud();
      container.innerHTML = `
        <div class="lock-history">
          ${history
            .map(
              (h) => `<div class="lock-row">
                <div class="lock-digits">${h.guess.map((d) => `<span class="lock-digit">${d}</span>`).join("")}</div>
                <div class="lock-pegs">
                  <span class="peg-exact">${h.exact} exact</span>
                  <span style="color:var(--muted);">·</span>
                  <span class="peg-near">${h.near} misplaced</span>
                </div>
              </div>`
            )
            .join("")}
        </div>
        <div class="lock-input-row">
          ${[0, 1, 2, 3]
            .map(
              (i) => `<input class="lock-slot" id="slot${i}" maxlength="1" inputmode="numeric" autocomplete="off" />`
            )
            .join("")}
          <button class="btn btn-primary" id="submitLockBtn">Test</button>
        </div>
        <div class="feedback-banner ${fbClass}">${feedback}</div>
      `;

      const slots = [0, 1, 2, 3].map((i) => container.querySelector(`#slot${i}`));
      slots[0].focus();
      slots.forEach((inp, i) => {
        inp.oninput = () => {
          inp.value = inp.value.replace(/[^1-6]/g, "");
          if (inp.value && i < 3) slots[i + 1].focus();
        };
        inp.onkeydown = (e) => {
          if (e.key === "Backspace" && !inp.value && i > 0) slots[i - 1].focus();
          if (e.key === "Enter") submitGuess();
        };
      });
      container.querySelector("#submitLockBtn").onclick = submitGuess;
    }

    function nextPuzzle() {
      puzzleNum++;
      if (puzzleNum >= PUZZLES) {
        cleanup();
        const avgTries = (totalAttemptsUsed / PUZZLES).toFixed(1);
        onComplete({
          scoreLabel: `${solved}/${PUZZLES} solved`,
          primaryMetric: solved * 50 - Math.round(totalAttemptsUsed * 2),
          metrics: [
            { label: "Locks Solved", value: `${solved}/${PUZZLES}` },
            { label: "Avg Attempts", value: `${avgTries}` },
            { label: "Total Guesses", value: `${totalAttemptsUsed}` }
          ],
          summary:
            solved === PUZZLES && totalAttemptsUsed <= 9
              ? "Efficient deductive elimination — minimized wasted guesses."
              : "Systematic elimination (e.g., testing 1-2-3-4 first, then isolating positions) reliably solves in 4–5 turns."
        });
        return;
      }
      secret = genSecret();
      history = [];
      render("New lock generated! 4 unique digits from 1 to 6.");
    }

    function submitGuess() {
      const vals = [0, 1, 2, 3].map((i) => Number(container.querySelector(`#slot${i}`).value));
      if (vals.some((v) => v < 1 || v > 6)) {
        render("Enter four digits from 1 to 6.", "feedback-warn");
        return;
      }
      if (new Set(vals).size !== 4) {
        render("All 4 digits must be unique (no repeats).", "feedback-warn");
        return;
      }
      const { exact, near } = scoreGuess(vals, secret);
      history.push({ guess: vals, exact, near });
      totalAttemptsUsed++;

      if (exact === 4) {
        solved++;
        render(`Unlocked in ${history.length} tries!`, "feedback-ok");
        timers.push(setTimeout(nextPuzzle, 950));
      } else if (history.length >= MAX_TRIES) {
        render(`Locked out! Code was ${secret.join("-")}.`, "feedback-err");
        timers.push(setTimeout(nextPuzzle, 1250));
      } else {
        render(`${exact} exact, ${near} misplaced. ${MAX_TRIES - history.length} tries left.`);
      }
    }

    render();

    function cleanup() {
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 7. DUAL FOCUS (TASK SWITCHING)
   * ========================================================================= */
  function runDualFocus(container, hudEl, onComplete) {
    const TOTAL = 24;
    const VOWELS = ["A", "E", "I", "U"];
    const CONSONANTS = ["G", "K", "M", "R"];
    const trials = [];
    let prevTask = randInt(0, 1) === 0 ? "LETTER" : "NUMBER";

    for (let i = 0; i < TOTAL; i++) {
      const isSwitch = i > 0 && Math.random() < 0.5;
      const task = isSwitch ? (prevTask === "LETTER" ? "NUMBER" : "LETTER") : prevTask;
      const isVowel = Math.random() < 0.5;
      const letter = isVowel ? VOWELS[randInt(0, 3)] : CONSONANTS[randInt(0, 3)];
      const num = randInt(2, 9);
      const expected =
        task === "LETTER" ? (isVowel ? "L" : "R") : num % 2 === 1 ? "L" : "R";
      trials.push({ task, letter, num, expected, isSwitch: i > 0 && task !== prevTask });
      prevTask = task;
    }

    let idx = 0;
    let locked = false;
    let start = 0;
    let correct = 0;
    const repeatRT = [];
    const switchRT = [];
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Trial <strong>${Math.min(idx + 1, TOTAL)}/${TOTAL}</strong></span>
        <span>Correct <strong>${correct}</strong></span>`;
    }

    function render(feedback = "", fbClass = "") {
      updateHud();
      const t = trials[idx];
      const stim = `${t.letter}${t.num}`;
      container.innerHTML = `
        <div class="dual-grid">
          <div class="dual-quad ${t.task === "LETTER" ? "active" : ""}">
            <div class="dual-rule-tag">LETTER: Vowel (←) · Cons (→)</div>
            <div class="dual-stim">${t.task === "LETTER" ? stim : ""}</div>
          </div>
          <div class="dual-quad ${t.task === "NUMBER" ? "active" : ""}">
            <div class="dual-rule-tag">NUMBER: Odd (←) · Even (→)</div>
            <div class="dual-stim">${t.task === "NUMBER" ? stim : ""}</div>
          </div>
        </div>
        <div class="feedback-banner ${fbClass}">${feedback}</div>
        <div class="actions-row">
          <button class="btn btn-lg" id="dualLeft">Vowel / Odd [A / ←]</button>
          <button class="btn btn-lg" id="dualRight">Consonant / Even [D / →]</button>
        </div>
      `;
      container.querySelector("#dualLeft").onclick = () => answer("L");
      container.querySelector("#dualRight").onclick = () => answer("R");
      start = performance.now();
    }

    function answer(side) {
      if (locked) return;
      locked = true;
      const rt = Math.round(performance.now() - start);
      const t = trials[idx];
      const ok = side === t.expected;
      if (ok) {
        correct++;
        (t.isSwitch ? switchRT : repeatRT).push(rt);
      }
      idx++;
      if (idx >= TOTAL) {
        cleanup();
        const acc = Math.round((correct / TOTAL) * 100);
        const avgRep = Math.round(mean(repeatRT));
        const avgSw = Math.round(mean(switchRT));
        const cost = avgSw - avgRep;
        onComplete({
          scoreLabel: `${acc}% · +${Math.max(0, cost)}ms switch`,
          primaryMetric: acc,
          metrics: [
            { label: "Accuracy", value: `${acc}%` },
            { label: "Repeat RT", value: `${avgRep || "-"} ms` },
            { label: "Switch RT", value: `${avgSw || "-"} ms` },
            { label: "Switch Cost", value: `${cost >= 0 ? "+" : ""}${cost} ms` }
          ],
          summary:
            acc >= 88 && cost < 150
              ? "Agile mental task-switching with low reconfiguration overhead."
              : "Focus first on which box lights up before reading the character."
        });
        return;
      }
      const fb = container.querySelector(".feedback-banner");
      fb.className = `feedback-banner ${ok ? "feedback-ok" : "feedback-err"}`;
      fb.textContent = ok ? `Correct (${rt} ms)` : "Wrong classification";
      timers.push(
        setTimeout(() => {
          locked = false;
          render();
        }, 280)
      );
    }

    function onKey(e) {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        answer("L");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        answer("R");
      }
    }

    window.addEventListener("keydown", onKey);
    render("Classify by the active box's rule.");

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * 8. ENERGY ALLOCATOR (EFFORT VS REWARD / EEfRT)
   * ========================================================================= */
  function runEffort(container, hudEl, onComplete) {
    const ROUNDS = [
      { prob: 0.9, easyPts: 100, hardPts: 360 },
      { prob: 0.3, easyPts: 100, hardPts: 160 },
      { prob: 0.6, easyPts: 100, hardPts: 300 },
      { prob: 0.9, easyPts: 100, hardPts: 220 },
      { prob: 0.3, easyPts: 100, hardPts: 420 },
      { prob: 0.6, easyPts: 100, hardPts: 180 },
      { prob: 0.9, easyPts: 100, hardPts: 400 },
      { prob: 0.6, easyPts: 100, hardPts: 340 }
    ];
    let idx = 0;
    let totalPts = 0;
    let hardChoices = 0;
    let highProbHard = 0;
    let highProbTotal = 0;
    let completedTasks = 0;
    let phase = "choose";
    let taps = 0;
    let targetTaps = 10;
    let deadline = 0;
    let chosenHard = false;
    let tickInterval = null;
    const timers = [];

    function updateHud() {
      hudEl.innerHTML = `<span>Round <strong>${Math.min(idx + 1, ROUNDS.length)}/${ROUNDS.length}</strong></span>
        <span>Points <strong>${totalPts}</strong></span>
        <span>Hard Chosen <strong>${hardChoices}</strong></span>`;
    }

    function renderChoice() {
      phase = "choose";
      updateHud();
      const r = ROUNDS[idx];
      const pct = Math.round(r.prob * 100);
      container.innerHTML = `
        <div class="badge" style="font-size:13px;padding:6px 12px;">Win Probability if Completed: <strong>${pct}%</strong></div>
        <div class="choice-grid">
          <div class="choice-card" id="easyCard">
            <h4>Easy Task [1]</h4>
            <p>10 taps in 4.0 seconds</p>
            <p style="color:var(--success);font-weight:700;font-size:16px;">${r.easyPts} pts</p>
          </div>
          <div class="choice-card" id="hardCard">
            <h4>Hard Task [2]</h4>
            <p>26 taps in 5.5 seconds</p>
            <p style="color:var(--accent);font-weight:700;font-size:16px;">${r.hardPts} pts</p>
          </div>
        </div>
        <div class="feedback-banner">Choose a task to begin.</div>
      `;
      container.querySelector("#easyCard").onclick = () => startTask(false);
      container.querySelector("#hardCard").onclick = () => startTask(true);
    }

    function startTask(isHard) {
      if (phase !== "choose") return;
      phase = "tap";
      chosenHard = isHard;
      const r = ROUNDS[idx];
      if (isHard) hardChoices++;
      if (r.prob >= 0.6) {
        highProbTotal++;
        if (isHard) highProbHard++;
      }
      taps = 0;
      targetTaps = isHard ? 26 : 10;
      const durationMs = isHard ? 5500 : 4000;
      deadline = performance.now() + durationMs;

      renderTap(durationMs);
      tickInterval = setInterval(() => {
        const rem = Math.max(0, deadline - performance.now());
        const timeEl = container.querySelector("#tapTimer");
        if (timeEl) timeEl.textContent = `${(rem / 1000).toFixed(1)}s`;
        if (rem <= 0) {
          finishTask(false);
        }
      }, 60);
    }

    function renderTap(remMs) {
      updateHud();
      const pct = Math.min(100, Math.round((taps / targetTaps) * 100));
      container.innerHTML = `
        <div style="font-family:var(--mono);font-size:14px;color:var(--muted);">
          Time left: <strong id="tapTimer" style="color:var(--text);">${(remMs / 1000).toFixed(1)}s</strong> · Taps: <strong>${taps}/${targetTaps}</strong>
        </div>
        <div class="progress-track" style="max-width:420px;">
          <div class="progress-fill" id="tapFill" style="width:${pct}%"></div>
        </div>
        <button class="btn btn-primary btn-lg" id="tapBtn" style="min-width:220px;padding:18px 28px;font-size:17px;">
          TAP! [Space]
        </button>
      `;
      container.querySelector("#tapBtn").onclick = doTap;
    }

    function doTap() {
      if (phase !== "tap") return;
      taps++;
      const fill = container.querySelector("#tapFill");
      if (fill) fill.style.width = `${Math.min(100, Math.round((taps / targetTaps) * 100))}%`;
      const rem = Math.max(0, deadline - performance.now());
      if (taps >= targetTaps) {
        finishTask(true);
      } else {
        renderTap(rem);
      }
    }

    function finishTask(completed) {
      if (phase !== "tap") return;
      phase = "result";
      clearInterval(tickInterval);
      const r = ROUNDS[idx];
      let msg = "";
      let cls = "feedback-err";
      if (completed) {
        completedTasks++;
        const won = Math.random() <= r.prob;
        const pts = chosenHard ? r.hardPts : r.easyPts;
        if (won) {
          totalPts += pts;
          msg = `Completed & Won! +${pts} pts`;
          cls = "feedback-ok";
        } else {
          msg = `Completed, but probability roll missed (${Math.round(r.prob * 100)}%). +0 pts`;
          cls = "feedback-warn";
        }
      } else {
        msg = "Time expired before reaching target taps.";
      }

      container.innerHTML = `<div class="feedback-banner ${cls}" style="font-size:17px;">${msg}</div>`;
      idx++;
      timers.push(
        setTimeout(() => {
          if (idx >= ROUNDS.length) {
            cleanup();
            const hardPct = Math.round((hardChoices / ROUNDS.length) * 100);
            const highProbRate = highProbTotal ? Math.round((highProbHard / highProbTotal) * 100) : 0;
            onComplete({
              scoreLabel: `${totalPts} pts`,
              primaryMetric: totalPts,
              metrics: [
                { label: "Total Points", value: `${totalPts}` },
                { label: "Hard-Task Rate", value: `${hardPct}%` },
                { label: "High-Prob Hard Rate", value: `${highProbRate}%` },
                { label: "Tasks Completed", value: `${completedTasks}/${ROUNDS.length}` }
              ],
              summary:
                highProbRate >= 65
                  ? "Strong reward-driven effort allocation — willing to invest extra effort when expected payoff is high."
                  : "Conservative effort allocation — preferred lower-effort guaranteed completions."
            });
          } else {
            renderChoice();
          }
        }, 900)
      );
    }

    function onKey(e) {
      if (phase === "choose") {
        if (e.key === "1") startTask(false);
        if (e.key === "2") startTask(true);
      } else if (phase === "tap" && e.code === "Space") {
        e.preventDefault();
        doTap();
      }
    }

    window.addEventListener("keydown", onKey);
    renderChoice();

    function cleanup() {
      window.removeEventListener("keydown", onKey);
      clearInterval(tickInterval);
      timers.forEach(clearTimeout);
    }
    return cleanup;
  }

  /* =========================================================================
   * CATALOG EXPORT
   * ========================================================================= */
  window.PsychGames = [
    {
      id: "balloon",
      title: "Balloon Risk",
      paradigm: "BART",
      trait: "Risk Calibration",
      duration: "~2 min",
      description: "Inflate balloons for points and bank before they burst. Measures risk appetite and reward calibration.",
      instructions: [
        "Each pump adds +10 points to the current balloon, but increases the chance of bursting.",
        "If a balloon bursts, you lose all unbanked points on that balloon.",
        "Press Space to pump and Enter to bank across 15 balloons."
      ],
      run: runBalloon
    },
    {
      id: "gonogo",
      title: "Impulse Control",
      paradigm: "Go / No-Go",
      trait: "Response Inhibition",
      duration: "~1.5 min",
      description: "Respond rapidly to frequent green targets while withholding on rare red distractors.",
      instructions: [
        "Press Space (or click the box) as quickly as possible when you see a green ●.",
        "Do NOT press anything when you see a red ✕.",
        "28 rapid trials with randomized intervals."
      ],
      run: runGoNoGo
    },
    {
      id: "flanker",
      title: "Direction Focus",
      paradigm: "Eriksen Flanker",
      trait: "Selective Attention",
      duration: "~1 min",
      description: "Identify the center arrow direction while ignoring congruent or conflicting flanking arrows.",
      instructions: [
        "Five arrows appear in a row. Focus ONLY on the middle arrow.",
        "Press ← / A if the center arrow points left, or → / D if it points right.",
        "Respond as fast and accurately as possible across 28 trials."
      ],
      run: runFlanker
    },
    {
      id: "ruleswitch",
      title: "Rule Switcher",
      paradigm: "WCST",
      trait: "Cognitive Flexibility",
      duration: "~2 min",
      description: "Discover an unspoken card-matching rule (color, shape, or count) and adapt when it silently shifts.",
      instructions: [
        "Match the bottom target card to one of the 4 reference cards (click or press 1–4).",
        "Only one rule is active at a time: Color, Shape, or Count.",
        "After 6 consecutive correct matches, the hidden rule silently changes."
      ],
      run: runRuleSwitch
    },
    {
      id: "corsi",
      title: "Sequence Memory",
      paradigm: "Corsi Block-Tapping",
      trait: "Working Memory",
      duration: "~2 min",
      description: "Watch tiles illuminate on a 4×4 grid and reproduce progressively longer sequences.",
      instructions: [
        "Watch the sequence of blue glowing tiles carefully.",
        "Click the tiles in the exact same order once the sequence finishes.",
        "Each cleared round adds +1 tile. You have 2 lives."
      ],
      run: runCorsi
    },
    {
      id: "lockcracker",
      title: "Lock Cracker",
      paradigm: "Deductive Logic",
      trait: "Analytical Reasoning",
      duration: "~2.5 min",
      description: "Crack hidden 4-digit codes using exact and misplaced feedback within limited attempts.",
      instructions: [
        "Guess a 4-digit code using unique digits from 1 to 6 (no repeats).",
        "Exact = right digit in the right slot. Misplaced = right digit in the wrong slot.",
        "Solve 2 locks with up to 7 attempts each."
      ],
      run: runLockCracker
    },
    {
      id: "dualfocus",
      title: "Dual Focus",
      paradigm: "Task Switching",
      trait: "Mental Agility",
      duration: "~1.5 min",
      description: "Rapidly alternate between letter classification and number parity based on which panel activates.",
      instructions: [
        "A letter-number pair (e.g., E4) appears in either the Left or Right box.",
        "Left box (LETTER): Vowel = ←/A, Consonant = →/D.",
        "Right box (NUMBER): Odd = ←/A, Even = →/D."
      ],
      run: runDualFocus
    },
    {
      id: "effort",
      title: "Energy Allocator",
      paradigm: "EEfRT",
      trait: "Effort & Motivation",
      duration: "~2 min",
      description: "Weigh win probability against effort cost by choosing between easy and hard rapid-tap challenges.",
      instructions: [
        "Each round shows a win probability (30%, 60%, or 90%) and two tasks.",
        "Choose Easy (10 taps, lower points) or Hard (26 taps, higher points) using keys 1 or 2.",
        "Complete the tap bar before time runs out to roll for the reward."
      ],
      run: runEffort
    }
  ];
})();
