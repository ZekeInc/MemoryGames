// Pairs logic: dealing a shuffled grid of matching cards. No DOM code, so it
// loads in Node with require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;
  const Pictures = inNode ? require('./pictures.js') : root.Pictures;

  // Grid per level, as portrait columns × rows (landscape shows it turned).
  const LEVELS = {
    easy: { cols: 3, rows: 4 },     // 6 pairs
    medium: { cols: 4, rows: 4 },   // 8 pairs
    hard: { cols: 4, rows: 5 },     // 10 pairs
    expert: { cols: 5, rows: 6 },   // 15 pairs
  };
  const FACE_COUNT = Pictures.COUNT; // card pictures available (pictures.js)

  // A shuffled deal for `level`: one face number (0 to FACE_COUNT - 1) per
  // card, each used exactly twice. Which faces are used is random too.
  function deal(level, rand = Math.random) {
    const { cols, rows } = LEVELS[level];
    const faces = Common.sample(Common.range(FACE_COUNT), (cols * rows) / 2, rand);
    return Common.shuffle(faces.concat(faces), rand);
  }

  const isMatch = (faces, a, b) => a !== b && faces[a] === faces[b];

  // Where the other card of `i`'s pair is.
  const partner = (faces, i) => faces.findIndex((f, j) => j !== i && f === faces[i]);

  const api = { LEVELS, FACE_COUNT, deal, isMatch, partner };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pairs = api;
})(typeof self !== 'undefined' ? self : this);
