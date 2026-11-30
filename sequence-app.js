// Sequence UI: watch the pads light up, then tap them back in the same order.
// One more pad each round. Score = the longest sequence repeated correctly.
(function () {
  'use strict';

  const MODE = 'sequence';
  const SAVE_KEY = 'sequence-save-v1';
  const SOUND_KEY = 'sequence-sound-v1';   // 'on' / 'off' (off by default)

  // Pauses, in milliseconds (playback speed itself is in sequence.js).
  const LEAD_IN_MS = 700;         // after "Watch…" before the first pad lights
  const ROUND_PAUSE_MS = 600;     // after a round is right, before the next plays
  const SHOW_RIGHT_PAD_MS = 1200; // after a mistake, how long the right pad stays lit
  const TAP_TONE_MS = 180;        // how long a tapped pad's tone plays

  // Pad tones: notes of a pentatonic scale (C D E G A C D E), which sound
  // pleasant in any order. Pad i plays PAD_TONES[i], in Hz.
  const PAD_TONES = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3];
  // Names for screen readers, matching the colours --m0 to --m7 in style.css.
  const PAD_NAMES = ['terracotta', 'ochre', 'sage', 'slate blue', 'dusty rose', 'olive', 'lavender', 'teal'];

  const TAP_BUZZ_MS = 10;
  const MISTAKE_BUZZ = [40, 60, 40];

  const boardEl = document.getElementById('s-board');
  const lengthEl = document.getElementById('s-length');
  const bestEl = document.getElementById('s-best');
  const messageEl = document.getElementById('s-message');
  const levelEl = document.getElementById('s-level');
  const speedEl = document.getElementById('s-speed');
  const replayBtn = document.getElementById('s-replay');
  const soundBtn = document.getElementById('s-sound');

  const state = {
    level: '4',          // number of pads, a key of Sequence.LEVELS
    speedUp: true,       // playback gets faster as the sequence grows
    sequence: [],        // the whole sequence for this game (Sequence.create)
    length: 1,           // pads in the current round
    position: 0,         // how many pads of this round the player has tapped
    phase: 'watch',      // 'watch' (playing back), 'input' (player's turn), 'over'
    litPad: -1,          // pad lit by playback, or -1
    recorded: false,     // score already saved (at the first mistake, or the end)
    score: 0,            // the score that was recorded
    helped: false,       // Replay used before the score was recorded: can't set a best
  };

  const setMessage = GameMode.message(messageEl);
  const { buzz } = GameMode;
  const clock = GameMode.clock(MODE);

  // ---------- Sound ----------

  let soundOn = false;
  try { soundOn = localStorage.getItem(SOUND_KEY) === 'on'; } catch (e) { /* keep it off */ }

  function showSound() {
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.setAttribute('aria-label', `Sound: ${soundOn ? 'on' : 'off'}`);
  }

  function playPadTone(pad, ms) {
    if (soundOn) GameMode.tone(PAD_TONES[pad], ms);
  }

  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    showSound();
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch (e) { /* ignore */ }
    // A beep to confirm. It also lets the phone play the sounds that follow
    // from timers: browsers only allow audio once a tap has started it.
    playPadTone(0, TAP_TONE_MS);
  });
  showSound();

  // ---------- Best scores ----------

  // Key: the number of pads, then `-steady` when playback doesn't speed up
  // (e.g. '6', '6-steady').
  const scoreKey = () => state.level + (state.speedUp ? '' : '-steady');
  Scores.register(MODE, {
    title: 'Sequence',
    kind: 'score',
    column: 'Longest',
    label(key) {
      const [pads, steady] = key.split('-');
      return `${pads} pads` + (steady ? ', steady' : '');
    },
    order(key) {
      const [pads, steady] = key.split('-');
      return Number(pads) * 10 + (steady ? 1 : 0);
    },
  });
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // Saves the score once per game: the rounds completed before the first
  // mistake (or all of them). Returns the end of the message to show.
  function recordScore(score) {
    state.recorded = true;
    state.score = score;
    // A score of 0 (wrong on the first pad) counts as played but is never a best.
    const result = Scores.record(MODE, scoreKey(), score, !state.helped && score > 0);
    return Scores.verdict(result, state.helped, 'Replay used, so no best.');
  }

  // ---------- Saving ----------

  function save() {
    if (!state.sequence.length) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        level: state.level, speedUp: state.speedUp, sequence: state.sequence, length: state.length,
        over: state.phase === 'over', recorded: state.recorded, score: state.score, helped: state.helped,
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || !Array.isArray(saved.sequence) || !Sequence.isLevel(saved.level)) return false;
      Object.assign(state, {
        level: saved.level, speedUp: saved.speedUp !== false, sequence: saved.sequence,
        length: saved.length || 1, position: 0, phase: saved.over ? 'over' : 'watch', litPad: -1,
        recorded: !!saved.recorded, score: saved.score || 0, helped: !!saved.helped,
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let pads = [];
  let shown = [];   // last class drawn per pad, so redraws skip unchanged pads

  function build() {
    const padCount = Number(state.level);
    const { cols, rows } = Sequence.LEVELS[state.level];
    boardEl.style.setProperty('--cols', String(cols));
    boardEl.style.setProperty('--rows', String(rows));
    pads = Common.range(padCount).map((pad) => {
      const btn = document.createElement('button');
      btn.className = 'pad';
      btn.style.setProperty('--c', `var(--m${pad})`);
      btn.setAttribute('aria-label', `${PAD_NAMES[pad]} pad`);
      // pointerdown, not click, so the pad answers the moment it is touched.
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(pad); });
      // Keyboard (Enter / Space) still works through click; a touch's own
      // click is skipped because pointerdown already handled it.
      btn.addEventListener('click', (e) => { if (e.detail === 0) tap(pad); });
      return btn;
    });
    shown = [];
    boardEl.replaceChildren(...pads);
  }

  function draw() {
    pads.forEach((pad, i) => {
      const cls = 'pad' + (i === state.litPad ? ' lit' : '');
      if (shown[i] === cls) return;
      shown[i] = cls;
      pad.className = cls;
    });
    boardEl.classList.toggle('waiting', state.phase !== 'input');
    lengthEl.textContent = `Length: ${state.length}`;
    replayBtn.disabled = state.phase !== 'input';
    showBest();
  }

  // A quick flash on a tapped pad (CSS animation), restarted on every tap.
  function flash(pad) {
    const el = pads[pad];
    el.classList.remove('flash');
    void el.offsetWidth;   // restart the animation
    el.classList.add('flash');
    shown[pad] = null;     // the class list changed outside draw()
  }

  // ---------- Playing ----------

  // Plays the current round back, then hands over to the player.
  // `note` replaces the "Watch…" message (e.g. after Replay).
  async function playRound(note) {
    state.phase = 'watch';
    state.position = 0;
    state.litPad = -1;
    setMessage(note || (state.recorded ? `Watch… (practice: score stays ${state.score})` : 'Watch…'));
    draw();
    if (!await clock.wait(LEAD_IN_MS)) return;
    const { litMs, gapMs } = Sequence.timing(state.length, state.speedUp);
    for (let step = 0; step < state.length; step++) {
      state.litPad = state.sequence[step];
      playPadTone(state.litPad, litMs);
      draw();
      if (!await clock.wait(litMs)) return;
      state.litPad = -1;
      draw();
      if (!await clock.wait(gapMs)) return;
    }
    state.phase = 'input';
    showTurn();
    draw();
  }

  const showTurn = () => setMessage(`Your turn: ${state.position} of ${state.length}`);

  function tap(pad) {
    if (state.phase !== 'input') return;
    flash(pad);
    playPadTone(pad, TAP_TONE_MS);
    if (!Sequence.isCorrect(state.sequence, state.position, pad)) return mistake();
    buzz(TAP_BUZZ_MS);
    state.position++;
    if (state.position < state.length) return showTurn();
    roundDone();
  }

  async function roundDone() {
    if (state.length >= Sequence.MAX_LENGTH) return finish();
    state.phase = 'watch';
    setMessage('Right!', 'win');
    draw();
    if (!await clock.wait(ROUND_PAUSE_MS)) return;
    state.length++;
    save();
    playRound();
  }

  // Remembered the longest possible sequence.
  function finish() {
    state.phase = 'over';
    const verdict = state.recorded ? '' : recordScore(Sequence.MAX_LENGTH);
    setMessage(`You remembered all ${Sequence.MAX_LENGTH}!` + verdict, 'win');
    draw();
    save();
  }

  // A wrong pad: the score stops here (the rounds completed so far). In
  // forgiving mode the round plays again; otherwise the game ends.
  async function mistake() {
    buzz(MISTAKE_BUZZ);
    boardEl.classList.remove('shake');
    void boardEl.offsetWidth;   // restart the animation
    boardEl.classList.add('shake');
    const firstMistake = !state.recorded;
    const verdict = firstMistake ? recordScore(state.length - 1) : '';
    const forgiving = Forgiving.isOn();
    state.phase = forgiving ? 'watch' : 'over';
    // Show which pad was right.
    state.litPad = state.sequence[state.position];
    if (forgiving) {
      // The next "Watch…" says the game goes on as practice.
      setMessage(firstMistake ? `Not quite. Score: ${state.score}.${verdict}` : 'Not quite.', 'bad');
    } else {
      setMessage(`Game over. Score: ${state.score}.${verdict}`, 'bad');
    }
    draw();
    save();
    if (!await clock.wait(SHOW_RIGHT_PAD_MS)) return;
    state.litPad = -1;
    draw();
    if (forgiving) playRound(firstMistake ? undefined : 'Watch again…');
  }

  function replay() {
    if (state.phase !== 'input') return;
    if (!state.recorded) state.helped = true;
    save();
    playRound(state.recorded ? 'Watch again…' : "Watch again… (Replay: this game can't set a best)");
  }

  function newGame(level = state.level, speedUp = state.speedUp) {
    clock.cancel();
    Object.assign(state, {
      level, speedUp, sequence: Sequence.create(Number(level)), length: 1, position: 0,
      phase: 'watch', litPad: -1, recorded: false, score: 0, helped: false,
    });
    build();
    save();
    playRound();
  }

  // Something to lose: rounds done and the score not saved yet.
  const inProgress = () => state.length > 1 && state.phase !== 'over' && !state.recorded;

  document.getElementById('s-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  replayBtn.addEventListener('click', replay);
  GameMode.rules('s');

  // Tell the player when forgiving mode is switched while this game shows.
  window.addEventListener('forgivingchange', (e) => {
    if (!GameMode.isActive(MODE) || state.phase === 'over') return;
    setMessage(e.detail ? 'Forgiving mode on: mistakes let you try again.' : 'Forgiving mode off: a mistake ends the game.');
  });

  // ---------- Preferences ----------
  // Changes apply only on "New game"; Cancel, Escape and tapping outside revert.

  const prefsModal = document.getElementById('s-prefs-modal');
  const prefsBtn = document.getElementById('s-prefs');
  const showPrefs = GameMode.popup(prefsModal, prefsBtn, levelEl, () => showPrefs(false));
  prefsBtn.addEventListener('click', () => {
    levelEl.value = state.level;
    speedEl.value = state.speedUp ? 'up' : 'steady';
    showPrefs(true);
  });
  document.getElementById('s-prefs-cancel').addEventListener('click', () => showPrefs(false));
  document.getElementById('s-prefs-apply').addEventListener('click', () => {
    if (!GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) return;
    showPrefs(false);
    newGame(levelEl.value, speedEl.value === 'up');
  });

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    if (!load()) return newGame();
    build();
    if (state.phase === 'over') {
      setMessage(`Game over. Score: ${state.score}. Tap New for another game.`);
      return draw();
    }
    // A saved game carries on from the start of its round.
    playRound();
  });
})();
