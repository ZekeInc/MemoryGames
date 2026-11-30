// Number span logic: a number shows; the player types it back (or backwards).
// One digit longer each round. No DOM code, so it loads in Node with
// require() for testing.
(function (root) {
  'use strict';

  const inNode = typeof module !== 'undefined' && module.exports;
  const Common = inNode ? require('./common.js') : root.Common;

  const START_LENGTH = 3;   // digits in the first round
  const MAX_LENGTH = 20;    // reaching this wins (far past most people's span of about 7)
  const DIGITS = 10;

  // A random number `length` digits long, as a string (it can start with 0).
  // Never the same digit twice in a row (Common.sequence), so "77" never
  // turns into a guess about how many 7s there were.
  const create = (length, rand = Math.random) => Common.sequence(length, DIGITS, rand).join('');

  // What the player should type: the number, or the number backwards.
  const answer = (number, backwards) => (backwards ? number.split('').reverse().join('') : number);

  const api = { START_LENGTH, MAX_LENGTH, create, answer };
  if (inNode) module.exports = api;
  else root.NumberSpan = api;
})(typeof self !== 'undefined' ? self : this);
