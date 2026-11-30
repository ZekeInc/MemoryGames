// What's missing logic: a set of pictures shows, one disappears, and the
// player picks which one went from a few choices. No DOM code, so it loads
// in Node with require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;
  const Pictures = inNode ? require('./pictures.js') : root.Pictures;

  // Pictures per level, laid out as portrait columns × rows (one per spot).
  const LEVELS = {
    easy: { count: 4, cols: 2, rows: 2 },
    medium: { count: 6, cols: 2, rows: 3 },
    hard: { count: 9, cols: 3, rows: 3 },
    expert: { count: 12, cols: 3, rows: 4 },
  };

  // Answers to pick from: the missing picture plus pictures that were NOT
  // shown (so the player has to remember, not just compare). Expert shows 12
  // of the 15 pictures, which leaves exactly 3 others.
  const CHOICE_COUNT = 4;

  const EMPTY = -1;   // a spot with no picture

  // One round:
  //   before:  picture number per spot, as first shown
  //   after:   the same with one gone (EMPTY); with `shuffle`, the pictures
  //            left are also moved to new spots
  //   missing: the picture that went;  missingSpot: where it was
  //   choices: CHOICE_COUNT pictures, in random order, one of them `missing`
  function round(level, shuffle, rand = Math.random) {
    const { count } = LEVELS[level];
    const allPictures = Common.range(Pictures.COUNT);
    const before = Common.sample(allPictures, count, rand);
    const missingSpot = Common.randInt(count, rand);
    const missing = before[missingSpot];

    let after = before.slice();
    after[missingSpot] = EMPTY;
    if (shuffle) after = Common.shuffle(after, rand);

    const notShown = allPictures.filter((picture) => !before.includes(picture));
    const decoys = Common.sample(notShown, CHOICE_COUNT - 1, rand);
    const choices = Common.shuffle([missing, ...decoys], rand);
    return { before, after, missing, missingSpot, choices };
  }

  const isLevel = (level) => Object.prototype.hasOwnProperty.call(LEVELS, level);

  const api = { LEVELS, CHOICE_COUNT, EMPTY, round, isLevel };
  if (inNode) module.exports = api;
  else root.Missing = api;
})(typeof self !== 'undefined' ? self : this);
