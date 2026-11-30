// Where was it logic: pictures show in spots on a grid, then disappear; the
// player puts each one back where it was, one at a time. No DOM code, so it
// loads in Node with require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;
  const Pictures = inNode ? require('./pictures.js') : root.Pictures;

  // Pictures per level, and the grid they hide in (portrait columns × rows).
  const LEVELS = {
    easy: { count: 3, cols: 3, rows: 3 },
    medium: { count: 5, cols: 3, rows: 4 },
    hard: { count: 6, cols: 4, rows: 4 },
    expert: { count: 8, cols: 4, rows: 5 },
  };

  const EMPTY = -1;   // a spot with no picture

  // One round:
  //   spots: picture number per spot (EMPTY for most of them)
  //   order: the spots holding pictures, in the random order they are asked for
  function round(level, rand = Math.random) {
    const { count, cols, rows } = LEVELS[level];
    const spots = new Array(cols * rows).fill(EMPTY);
    const pictures = Common.sample(Common.range(Pictures.COUNT), count, rand);
    const used = Common.sample(Common.range(cols * rows), count, rand);
    used.forEach((spot, i) => { spots[spot] = pictures[i]; });
    return { spots, order: Common.shuffle(used.slice(), rand) };
  }

  const isLevel = (level) => Object.prototype.hasOwnProperty.call(LEVELS, level);

  const api = { LEVELS, EMPTY, round, isLevel };
  if (inNode) module.exports = api;
  else root.Where = api;
})(typeof self !== 'undefined' ? self : this);
