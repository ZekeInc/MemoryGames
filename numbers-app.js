// Number span UI: a number shows; type it back (or backwards) on the keypad.
// One digit longer each round you get right. Score = the longest number.
(function () {
  'use strict';

  const MODE = 'numbers';
  const SAVE_KEY = 'numbers-save-v1';
  const SHOW_MS_PER_DIGIT = 1000;  // timed: how long the number shows, per digit
  const RIGHT_PAUSE_MS = 900;      // after a right answer, before the next number
  const SHOW_ANSWER_MS = 2200;     // after a mistake, how long the right answer shows
  const PEEK_MS = 1500;            // how long Peek shows the number again
  const KEY_BUZZ_MS = 8;
  const MISTAKE_BUZZ = [40, 60, 40];

  // The keypad, row by row (3 × 4). ⌫ deletes the last digit; ✕ clears.
  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✕'];
  const KEY_NAMES = { '⌫': 'Delete', '✕': 'Clear' };
  const BLANK = '_';   // a digit not typed yet

  const displayEl = document.getElementById('n-display');
  const keypadEl = document.getElementById('n-keypad');
  const readyBtn = document.getElementById('n-ready');
  const digitsEl = document.getElementById('n-digits');
  const bestEl = document.getElementById('n-best');
  const showEl = document.getElementById('n-show');
  const directionEl = document.getElementById('n-direction');

  const state = {
    timed: false,        // the number shows for SHOW_MS_PER_DIGIT a digit (else: until Ready)
    backwards: false,    // type it back from the last digit to the first
    length: NumberSpan.START_LENGTH,   // digits this round
    completed: 0,        // the longest number got right so far (the score)
    number: '',          // this round's number
    typed: '',           // what the player has typed
    phase: 'study',      // 'study', 'answer', 'peek', 'result', 'showing' (a mistake's answer), 'over'
  };

  const setMessage = GameMode.message(document.getElementById('n-message'));
  const clock = GameMode.clock(MODE);

  // ---------- Best scores ----------

  // Key: 'ready' or 'timed', then '-backwards' (e.g. 'timed-backwards').
  const scoreKey = () => (state.timed ? 'timed' : 'ready') + (state.backwards ? '-backwards' : '');
  Scores.register(MODE, {
    title: 'Number span',
    kind: 'score',
    column: 'Longest',
    label(key) {
      const [show, backwards] = key.split('-');
      return (show === 'timed' ? 'Timed' : 'Tap when ready') + (backwards ? ', backwards' : '');
    },
    order(key) {
      const [show, backwards] = key.split('-');
      return (show === 'timed' ? 10 : 0) + (backwards ? 1 : 0);
    },
  });
  const score = GameMode.scoreKeeper(MODE, scoreKey, 'Peek used, so no best.');
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // ---------- Saving ----------
  // Saves the game between rounds; a saved game carries on with a new number.

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        timed: state.timed, backwards: state.backwards, length: state.length, completed: state.completed,
        over: state.phase === 'over', score: score.toJSON(),
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || typeof saved.length !== 'number') return false;
      Object.assign(state, {
        timed: !!saved.timed, backwards: !!saved.backwards,
        length: Math.min(Math.max(saved.length, NumberSpan.START_LENGTH), NumberSpan.MAX_LENGTH),
        completed: saved.completed || 0,
      });
      score.load(saved.score || {});
      return saved;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let keys = [];

  function build() {
    keys = GameMode.tiles(keypadEl, 3, 4, (index) => pressKey(KEYS[index]));
    keys.forEach((key, index) => {
      key.textContent = KEYS[index];
      key.setAttribute('aria-label', KEY_NAMES[KEYS[index]] || KEYS[index]);
    });
  }

  const answer = () => NumberSpan.answer(state.number, state.backwards);

  // The display: the number (study, Peek), what's typed so far with blanks
  // (answer), or the right answer (after a mistake).
  function drawDisplay() {
    let text, cls = 'number-display';
    if (state.phase === 'study' || state.phase === 'peek') {
      text = state.number;
    } else if (state.phase === 'showing' || state.phase === 'over') {
      text = state.number ? answer() : '';
      cls += ' wrong';
    } else {
      text = state.typed + BLANK.repeat(state.length - state.typed.length);
      if (state.phase === 'result') cls += ' right';
    }
    displayEl.className = cls;
    displayEl.style.setProperty('--digits', String(Math.max(text.length, NumberSpan.START_LENGTH)));
    // Blanks in a muted colour; built from text, so no markup can sneak in.
    displayEl.replaceChildren(...text.split('').map((char) => {
      if (char !== BLANK) return document.createTextNode(char);
      const span = document.createElement('span');
      span.className = 'slot';
      span.textContent = char;
      return span;
    }));
  }

  function draw() {
    drawDisplay();
    keypadEl.classList.toggle('waiting', state.phase !== 'answer');
    readyBtn.hidden = !(state.phase === 'study' && !state.timed);
    digitsEl.textContent = `Digits: ${state.length}`;
    showBest();
  }

  // ---------- Playing ----------

  // `sameLength`: practice after a mistake (a new number, the same length).
  async function startRound() {
    state.number = NumberSpan.create(state.length);
    state.typed = '';
    state.phase = 'study';
    setMessage(GameMode.practiceNote(score, state.timed ? 'Remember the number…' : 'Remember the number, then tap Ready.'));
    draw();
    if (!state.timed) return;
    if (!await clock.wait(state.length * SHOW_MS_PER_DIGIT)) return;
    yourTurn();
  }

  function yourTurn() {
    state.phase = 'answer';
    setMessage(state.backwards ? 'Type it backwards.' : 'Type it in.');
    draw();
  }

  function ready() {
    if (state.phase === 'study' && !state.timed) yourTurn();
  }

  function pressKey(key) {
    if (state.phase !== 'answer') return;
    GameMode.buzz(KEY_BUZZ_MS);
    if (key === '⌫') state.typed = state.typed.slice(0, -1);
    else if (key === '✕') state.typed = '';
    else state.typed += key;
    draw();
    if (state.typed.length === state.length) check();
  }

  function check() {
    if (state.typed === answer()) return rightAnswer();
    mistake();
  }

  async function rightAnswer() {
    state.phase = 'result';
    // Practice (after a mistake was scored) doesn't move the score.
    if (!score.recorded) state.completed = Math.max(state.completed, state.length);
    if (state.length >= NumberSpan.MAX_LENGTH) return finish();
    setMessage('Right!', 'win');
    draw();
    state.length++;
    save();
    if (!await clock.wait(RIGHT_PAUSE_MS)) return;
    startRound();
  }

  function finish() {
    state.phase = 'over';
    const verdict = score.record(state.completed);
    setMessage(`You remembered ${state.length} digits, the most there are!${verdict}`, 'win');
    draw();
    save();
  }

  // Shows the right answer. Forgiving: a new number of the same length, as
  // practice. Otherwise the game is over.
  async function mistake() {
    GameMode.buzz(MISTAKE_BUZZ);
    GameMode.restartAnimation(displayEl, 'shake');
    const { forgiving, text } = score.mistake(state.completed);
    state.phase = forgiving ? 'showing' : 'over';
    setMessage(`${text} It was:`, 'bad');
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
    yourTurn();
  }

  function newGame(timed = state.timed, backwards = state.backwards) {
    clock.cancel();
    Object.assign(state, { timed, backwards, length: NumberSpan.START_LENGTH, completed: 0 });
    score.reset();
    save();
    startRound();
  }

  const inProgress = () => state.completed > 0 && state.phase !== 'over' && !score.recorded;

  readyBtn.addEventListener('click', ready);
  document.getElementById('n-peek').addEventListener('click', peek);
  document.getElementById('n-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  GameMode.rules('n');
  GameMode.preferences('n', {
    fill() { showEl.value = state.timed ? 'timed' : 'ready'; directionEl.value = state.backwards ? 'backwards' : 'forwards'; },
    apply() { newGame(showEl.value === 'timed', directionEl.value === 'backwards'); },
    inProgress,
  });

  // A physical keyboard works too: digits, Backspace, Escape (clear), and
  // Enter for Ready. Not while a pop-up is open.
  document.addEventListener('keydown', (e) => {
    if (!GameMode.isActive(MODE) || document.querySelector('.modal:not([hidden])')) return;
    if (/^[0-9]$/.test(e.key)) pressKey(e.key);
    else if (e.key === 'Backspace') pressKey('⌫');
    else if (e.key === 'Escape' && state.phase === 'answer') pressKey('✕');
    else if (e.key === 'Enter' && state.phase === 'study' && document.activeElement === document.body) ready();
    else return;
    e.preventDefault();
  });

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    build();
    const saved = load();
    if (!saved) return newGame();
    if (saved.over) {
      // A finished game, reopened: no number, final score.
      state.phase = 'over';
      state.number = '';
      draw();
      return setMessage(`Game over. Score: ${score.score}. Tap New for another game.`);
    }
    startRound();
  });
})();
