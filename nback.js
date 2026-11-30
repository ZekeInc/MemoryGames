// N-back logic: squares of a 3 × 3 grid light up one at a time; the player
// taps Match when the square is the same as the one N steps back. No DOM code,
// so it loads in Node with require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;

  const LEVELS = { 1: { back: 1 }, 2: { back: 2 }, 3: { back: 3 } };
  const SIZE = 3;                 // the grid is SIZE × SIZE (Grid recall's easy grid)
  const SQUARES = SIZE * SIZE;
  const SCORED_STEPS = 20;        // steps per round that count (the first N can't match)
  const MATCH_COUNT = 6;          // how many of those are matches (30%, the usual mix)

  // A round's squares: `back` warm-up steps, then SCORED_STEPS steps of which
  // exactly MATCH_COUNT repeat the square `back` steps earlier. The others are
  // always different from it, so there are no surprise extra matches.
  function create(back, rand = Math.random) {
    const total = back + SCORED_STEPS;
    const matchSteps = new Set(Common.sample(Common.range(SCORED_STEPS), MATCH_COUNT, rand).map((i) => i + back));
    const squares = [];
    for (let step = 0; step < total; step++) {
      if (matchSteps.has(step)) {
        squares.push(squares[step - back]);
      } else if (step < back) {
        squares.push(Common.randInt(SQUARES, rand));
      } else {
        // Any square except the one `back` steps earlier.
        const avoid = squares[step - back];
        const pick = Common.randInt(SQUARES - 1, rand);
        squares.push(pick >= avoid ? pick + 1 : pick);
      }
    }
    return squares;
  }

  const isMatch = (squares, step, back) => step >= back && squares[step] === squares[step - back];

  // Percent of the scored steps answered right: Match tapped on a match, or
  // not tapped on a step that wasn't one.
  const percent = (rightAnswers) => Math.round((rightAnswers / SCORED_STEPS) * 100);

  const isLevel = (level) => Object.prototype.hasOwnProperty.call(LEVELS, level);

  const api = { LEVELS, SIZE, SQUARES, SCORED_STEPS, MATCH_COUNT, create, isMatch, percent, isLevel };
  if (inNode) module.exports = api;
  else root.NBack = api;
})(typeof self !== 'undefined' ? self : this);
