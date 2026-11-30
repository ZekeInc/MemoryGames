// What's missing UI: study the pictures, tap Ready, one disappears; pick it
// from the choices. Score = streak of right answers.
(function () {
  'use strict';

  const MODE = 'missing';
  const SAVE_KEY = 'missing-save-v1';
  const RIGHT_PAUSE_MS = 900;      // after a right answer, before the next round
  const SHOW_ANSWER_MS = 1800;     // after a mistake, how long the answer shows
  const PEEK_MS = 1500;            // how long Peek shows the pictures again
  const RIGHT_BUZZ_MS = 15;
  const MISTAKE_BUZZ = [40, 60, 40];

  const boardEl = document.getElementById('m-board');
  const choicesEl = document.getElementById('m-choices');
  const readyBtn = document.getElementById('m-ready');
  const streakEl = document.getElementById('m-streak');
  const bestEl = document.getElementById('m-best');
  const levelEl = document.getElementById('m-level');
  const shuffleEl = document.getElementById('m-shuffle');

  const state = {
    level: 'easy',
    shuffle: false,      // the pictures left move to new spots
    round: null,         // Missing.round(): before, after, missing, missingSpot, choices
    phase: 'study',      // 'study', 'answer', 'peek', 'result', 'over'
    streak: 0,           // right answers in a row
    picked: -1,          // the choice tapped this round
  };

  const setMessage = GameMode.message(document.getElementById('m-message'));
  const clock = GameMode.clock(MODE);

  // ---------- Best scores ----------

  // Key: the level, then `-shuffle` with shuffle on (e.g. 'hard-shuffle').
  const scoreKey = () => state.level + (state.shuffle ? '-shuffle' : '');
  const levelName = (level) => levelEl.querySelector(`option[value="${level}"]`).textContent;
  const LEVEL_ORDER = Object.keys(Missing.LEVELS);
  Scores.register(MODE, {
    title: "What's missing",
    kind: 'score',
    column: 'Streak',
    label(key) {
      const [level, shuffle] = key.split('-');
      return levelName(level) + (shuffle ? ', shuffled' : '');
    },
    order(key) {
      const [level, shuffle] = key.split('-');
      return LEVEL_ORDER.indexOf(level) * 10 + (shuffle ? 1 : 0);
    },
  });
  const score = GameMode.scoreKeeper(MODE, scoreKey, 'Peek used, so no best.');
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // ---------- Saving ----------
  // Saves the game between rounds; a saved game carries on with a new round.

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        level: state.level, shuffle: state.shuffle, streak: state.streak,
        over: state.phase === 'over', score: score.toJSON(),
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || !Missing.isLevel(saved.level)) return false;
      Object.assign(state, { level: saved.level, shuffle: !!saved.shuffle, streak: saved.streak || 0 });
      score.load(saved.score || {});
      return saved;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let tiles = [];

  function build() {
    const { cols, rows } = Missing.LEVELS[state.level];
    tiles = GameMode.tiles(boardEl, cols, rows);   // not tapped: answers are the choices
  }

  // What each spot shows now: the pictures as first shown (study, Peek), or
  // with one gone (answer); after answering, the missing one comes back.
  function spotPictures() {
    const { before, after, missing } = state.round;
    if (state.phase === 'study' || state.phase === 'peek') return before;
    if (state.phase === 'answer') return after;
    return after.map((picture) => (picture === Missing.EMPTY ? missing : picture));
  }

  function drawBoard() {
    const pictures = spotPictures();
    const answered = state.phase === 'result' || state.phase === 'over';
    tiles.forEach((tile, spot) => {
      const picture = pictures[spot];
      const wasGone = answered && state.round.after[spot] === Missing.EMPTY;
      let cls = 'tile';
      if (picture === Missing.EMPTY) cls += ' gap';
      else cls += ' picture' + (wasGone ? ' right' : '');
      GameMode.drawTile(tile, cls, picture === Missing.EMPTY ? '' : Pictures.svg(picture),
        picture === Missing.EMPTY ? 'empty spot' : Pictures.NAMES[picture]);
    });
  }

  function drawChoices() {
    const showing = state.phase === 'answer' || state.phase === 'result' || state.phase === 'over';
    choicesEl.hidden = !showing;
    readyBtn.hidden = state.phase !== 'study';
    if (!showing) return;
    const answered = state.phase !== 'answer';
    [...choicesEl.children].forEach((button, i) => {
      const picture = state.round.choices[i];
      let cls = 'tile picture';
      if (answered && picture === state.round.missing) cls += ' right';
      else if (answered && picture === state.picked) cls += ' wrong';
      GameMode.drawTile(button, cls, Pictures.svg(picture), Pictures.NAMES[picture]);
    });
  }

  function draw() {
    drawBoard();
    drawChoices();
    streakEl.textContent = `Streak: ${state.streak}`;
    showBest();
  }

  // The choice buttons are made once and reused every round.
  function buildChoices() {
    const buttons = Common.range(Missing.CHOICE_COUNT).map((i) => {
      const button = document.createElement('button');
      button.className = 'tile picture';
      GameMode.onPress(button, () => answer(state.round.choices[i]));
      return button;
    });
    choicesEl.replaceChildren(...buttons);
  }

  // ---------- Playing ----------

  function startRound() {
    state.round = Missing.round(state.level, state.shuffle);
    state.phase = 'study';
    state.picked = -1;
    setMessage(GameMode.practiceNote(score, 'Remember the pictures, then tap Ready.'));
    draw();
  }

  function ready() {
    if (state.phase !== 'study') return;
    state.phase = 'answer';
    setMessage('Which one is missing?');
    draw();
  }

  async function answer(picture) {
    if (state.phase !== 'answer') return;
    state.picked = picture;
    if (picture === state.round.missing) return rightAnswer();
    mistake();
  }

  async function rightAnswer() {
    GameMode.buzz(RIGHT_BUZZ_MS);
    state.streak++;
    state.phase = 'result';
    setMessage('Right!', 'win');
    draw();
    save();
    if (!await clock.wait(RIGHT_PAUSE_MS)) return;
    startRound();
  }

  async function mistake() {
    GameMode.buzz(MISTAKE_BUZZ);
    GameMode.restartAnimation(choicesEl, 'shake');
    const { forgiving, text } = score.mistake(state.streak);
    state.phase = forgiving ? 'result' : 'over';
    if (forgiving) state.streak = 0;   // practice: a new streak (it doesn't count)
    setMessage(text, 'bad');
    draw();
    save();
    if (!forgiving) return;
    if (!await clock.wait(SHOW_ANSWER_MS)) return;
    startRound();
  }

  async function peek() {
    if (state.phase !== 'answer') return;
    score.help();
    state.phase = 'peek';
    setMessage(score.recorded ? 'Peek' : "Peek: this game can't set a best.");
    draw();
    save();
    if (!await clock.wait(PEEK_MS)) return;
    state.phase = 'answer';
    setMessage('Which one is missing?');
    draw();
  }

  function newGame(level = state.level, shuffle = state.shuffle) {
    clock.cancel();
    Object.assign(state, { level, shuffle, streak: 0 });
    score.reset();
    build();
    save();
    startRound();
  }

  // Something to lose: a streak whose score isn't saved yet.
  const inProgress = () => state.streak > 0 && state.phase !== 'over' && !score.recorded;

  readyBtn.addEventListener('click', ready);
  document.getElementById('m-peek').addEventListener('click', peek);
  document.getElementById('m-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  GameMode.rules('m');
  GameMode.preferences('m', {
    fill() { levelEl.value = state.level; shuffleEl.value = state.shuffle ? 'yes' : 'no'; },
    apply() { newGame(levelEl.value, shuffleEl.value === 'yes'); },
    inProgress,
  });

  // A finished game, reopened: empty board, final score.
  function showGameOver() {
    state.phase = 'over';
    readyBtn.hidden = true;
    choicesEl.hidden = true;
    tiles.forEach((tile) => GameMode.drawTile(tile, 'tile'));
    streakEl.textContent = `Streak: ${state.streak}`;
    showBest();
    setMessage(`Game over. Score: ${score.score}. Tap New for another game.`);
  }

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    buildChoices();
    const saved = load();
    if (!saved) return newGame();
    build();
    if (saved.over) return showGameOver();
    startRound();
  });
})();
