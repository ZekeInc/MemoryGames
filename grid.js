// Grid recall logic: some squares of a grid light up; the player taps the same
// squares (in any order, or in the order they lit). One more square each
// round. No DOM code, so it loads in Node with require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;

  // Grid size per level (it is square: size × size).
  const LEVELS = {
    easy: { size: 3 },
    medium: { size: 4 },
    hard: { size: 5 },
    expert: { size: 6 },
  };

  const START_COUNT = 3;        // squares lit in the first round
  const MOST_LIT_SHARE = 0.6;   // at most this share of the grid lights up

  // The most squares a level can light: past this it stops being about
  // memory (most of the grid is lit), so reaching it wins the game.
  // 3 × 3: 5, 4 × 4: 9, 5 × 5: 15, 6 × 6: 21.
  function maxCount(level) {
    const { size } = LEVELS[level];
    return Math.floor(size * size * MOST_LIT_SHARE);
  }

  // `count` different squares (0 to size² - 1), in the order they light up.
  function pattern(level, count, rand = Math.random) {
    const { size } = LEVELS[level];
    return Common.sample(Common.range(size * size), count, rand);
  }

  // Is tapping `square` right? `tapped` = squares already tapped correctly
  // this round. In order: it must be the next one. Any order: any lit square
  // not tapped yet.
  function isCorrect(lit, tapped, square, inOrder) {
    if (inOrder) return lit[tapped.length] === square;
    return lit.includes(square) && !tapped.includes(square);
  }

  const isLevel = (level) => Object.prototype.hasOwnProperty.call(LEVELS, level);

  const api = { LEVELS, START_COUNT, maxCount, pattern, isCorrect, isLevel };
  if (inNode) module.exports = api;
  else root.GridRecall = api;
})(typeof self !== 'undefined' ? self : this);
