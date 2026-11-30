// Sequence logic: a growing "watch and repeat" sequence of coloured pads, like
// the classic Simon toy. No DOM code, so it loads in Node with require() for
// testing.
(function (root) {
  'use strict';

  const Common = typeof module !== 'undefined' && module.exports ? require('./common.js') : root.Common;

  // Pad layout per level, as portrait columns × rows (landscape shows it
  // turned, like Pairs). The level's key is its number of pads.
  const LEVELS = {
    4: { cols: 2, rows: 2 },
    6: { cols: 2, rows: 3 },
    8: { cols: 2, rows: 4 },
  };

  // The longest sequence a game can reach. Remembering all of it wins the game.
  // (World-class players manage around 30–40, so this is never in the way.)
  const MAX_LENGTH = 99;

  // How fast the sequence plays back: each pad is lit for `litMs`, with
  // `gapMs` dark between pads. With speed-up on, later rounds play faster,
  // like the classic toy. Tiers are checked from the top: the first one whose
  // `fromLength` the sequence has reached is used.
  const STEADY_TIMING = { litMs: 550, gapMs: 200 };
  const SPEED_UP_TIERS = [
    { fromLength: 14, litMs: 280, gapMs: 100 },
    { fromLength: 10, litMs: 360, gapMs: 120 },
    { fromLength: 6, litMs: 450, gapMs: 160 },
    { fromLength: 1, ...STEADY_TIMING },
  ];

  const isLevel = (level) => Object.prototype.hasOwnProperty.call(LEVELS, level);

  // The whole sequence for a new game, made up front so a saved game can carry
  // on with the same one. Round N plays the first N pads. Never the same pad
  // twice in a row (see Common.sequence), so every step is visible.
  function create(padCount, rand = Math.random) {
    return Common.sequence(MAX_LENGTH, padCount, rand);
  }

  // Playback timing for a round of `length` pads.
  function timing(length, speedUp) {
    if (!speedUp) return STEADY_TIMING;
    const tier = SPEED_UP_TIERS.find((t) => length >= t.fromLength);
    return { litMs: tier.litMs, gapMs: tier.gapMs };
  }

  // Is tapping `pad` right at step `position` (0 = first) of the sequence?
  const isCorrect = (sequence, position, pad) => sequence[position] === pad;

  const api = { LEVELS, MAX_LENGTH, STEADY_TIMING, isLevel, create, timing, isCorrect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sequence = api;
})(typeof self !== 'undefined' ? self : this);
