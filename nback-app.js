// N-back UI: squares light up one at a time; tap Match when the square is the
// same as the one N steps back. A round is 20 scored steps; score = percent
// right. Forgiving mode doesn't apply: every round is played to the end.
(function () {
  'use strict';

  const MODE = 'nback';
  const SAVE_KEY = 'nback-save-v1';   // just the level: a round is too short to save
  const STEP_MS = 2500;      // one step: a square lights, then a pause to answer
  const LIT_MS = 900;        // how long the square stays lit within its step
  const LEAD_IN_MS = 800;    // after Start, before the first square
  const FEEDBACK_MS = 400;   // how long the Match button shows right / wrong
  const MISTAKE_BUZZ = 40;

  const boardEl = document.getElementById('k-board');
  const matchBtn = document.getElementById('k-match');
  const stepEl = document.getElementById('k-step');
  const bestEl = document.getElementById('k-best');
  const levelEl = document.getElementById('k-level');

  const state = {
    level: '2',          // steps back, a key of NBack.LEVELS
    squares: [],         // this round's squares (NBack.create)
    step: -1,            // the step being shown, or -1
    litSquare: -1,       // the square lit right now, or -1
    pressed: false,      // Match tapped during this step
    rightAnswers: 0,     // scored steps answered right so far
    phase: 'idle',       // 'idle' (before Start), 'running', 'done'
  };

  const setMessage = GameMode.message(document.getElementById('k-message'));
  const clock = GameMode.clock(MODE);
  const back = () => NBack.LEVELS[state.level].back;

  // ---------- Best scores ----------

  const scoreKey = () => state.level;
  Scores.register(MODE, {
    title: 'N-back',
    kind: 'score',
    format: (percent) => `${percent}%`,
    label: (key) => `${key}-back`,
    order: Number,
  });
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: state.level })); } catch (e) { /* ignore */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (saved && NBack.isLevel(saved.level)) state.level = saved.level;
    } catch (e) { /* keep the default */ }
  }

  // ---------- Drawing ----------

  let tiles = [];

  function build() {
    tiles = GameMode.tiles(boardEl, NBack.SIZE, NBack.SIZE);   // nothing to tap on the board
  }

  // Scored steps start after the first N (they have nothing N steps back).
  const scoredStep = () => Math.max(0, state.step - back() + 1);

  function draw() {
    tiles.forEach((tile, square) => GameMode.drawTile(tile, square === state.litSquare ? 'tile lit' : 'tile'));
    stepEl.textContent = `Step: ${state.phase === 'running' ? scoredStep() : 0} of ${NBack.SCORED_STEPS}`;
    matchBtn.textContent = state.phase === 'running' ? 'Match' : state.phase === 'done' ? 'Start again' : 'Start';
    showBest();
  }

  // Briefly colours the Match button: 'right' or 'wrong'.
  async function feedback(result) {
    matchBtn.classList.remove('right', 'wrong');
    matchBtn.classList.add(result);
    await clock.wait(FEEDBACK_MS);
    matchBtn.classList.remove(result);
  }

  // ---------- Playing ----------

  async function runRound() {
    Object.assign(state, { squares: NBack.create(back()), step: -1, rightAnswers: 0, phase: 'running' });
    setMessage(`Tap Match when the square is the same as ${back()} back.`);
    draw();
    if (!await clock.wait(LEAD_IN_MS)) return;
    for (let step = 0; step < state.squares.length; step++) {
      if (!await playStep(step)) return;
      scoreStep(step);
    }
    finish();
  }

  // Lights one square and gives the player the rest of the step to answer.
  // Returns false if the round was stopped (New game).
  async function playStep(step) {
    state.step = step;
    state.pressed = false;
    state.litSquare = state.squares[step];
    draw();
    if (!await clock.wait(LIT_MS)) return false;
    state.litSquare = -1;
    draw();
    return clock.wait(STEP_MS - LIT_MS);
  }

  // At the end of a step: right if Match was tapped on a match, or not tapped
  // on anything else. A missed match is pointed out.
  function scoreStep(step) {
    if (step < back()) return;
    const match = NBack.isMatch(state.squares, step, back());
    if (match === state.pressed) state.rightAnswers++;
    else if (match) { setMessage('Missed a match.', 'bad'); feedback('wrong'); }
  }

  function pressMatch() {
    if (state.phase !== 'running') return startRound();
    if (state.pressed || state.step < back()) return;   // once per step; none before anything can match
    state.pressed = true;
    if (NBack.isMatch(state.squares, state.step, back())) {
      setMessage('Match!', 'win');
      feedback('right');
    } else {
      GameMode.buzz(MISTAKE_BUZZ);
      setMessage('Not a match.', 'bad');
      feedback('wrong');
    }
  }

  function finish() {
    state.phase = 'done';
    state.step = -1;
    const percent = NBack.percent(state.rightAnswers);
    const result = Scores.record(MODE, scoreKey(), percent, percent > 0);
    setMessage(`Score: ${percent}% (${state.rightAnswers} of ${NBack.SCORED_STEPS}).` + Scores.verdict(result, false), 'win');
    draw();
  }

  function startRound() {
    clock.cancel();
    runRound();
  }

  // Stops any round and waits for Start (New game, or new preferences).
  function newGame(level = state.level) {
    clock.cancel();
    Object.assign(state, { level, step: -1, litSquare: -1, phase: 'idle' });
    save();
    setMessage(`Tap Start. Then tap Match when a square is the same as ${back()} back.`);
    draw();
  }

  const inProgress = () => state.phase === 'running';

  GameMode.onPress(matchBtn, pressMatch);
  document.getElementById('k-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Stop this round?')) newGame();
  });
  GameMode.rules('k');
  GameMode.preferences('k', {
    fill() { levelEl.value = state.level; },
    apply() { newGame(levelEl.value); },
    inProgress,
  });

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    load();
    build();
    newGame();
  });
})();
