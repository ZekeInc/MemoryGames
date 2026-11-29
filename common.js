// Logic helpers the memory games share: random numbers, shuffling and small
// array tools. No DOM code, so it loads in Node with require() for testing.
(function (root) {
  'use strict';

  // A seeded random number generator (mulberry32) returning 0 <= x < 1, so a
  // deal can be repeated in tests. Without a seed it uses Math.random.
  function rng(seed) {
    if (seed === undefined) return Math.random;
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Whole number from 0 to n - 1.
  const randInt = (n, rand = Math.random) => Math.floor(rand() * n);

  // Shuffles `arr` in place (Fisher–Yates) and returns it.
  function shuffle(arr, rand = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(i + 1, rand);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // `k` different items from `arr`, in random order (arr is not changed).
  const sample = (arr, k, rand = Math.random) => shuffle(arr.slice(), rand).slice(0, k);

  // [0, 1, ..., n - 1]
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  // A random sequence of `length` items from 0 to n - 1, never the same item
  // twice in a row (when n > 1), for "watch and repeat" games.
  function sequence(length, n, rand = Math.random) {
    const out = [];
    for (let i = 0; i < length; i++) {
      let x = randInt(n, rand);
      if (n > 1 && i && x === out[i - 1]) x = (x + 1 + randInt(n - 1, rand)) % n;
      out.push(x);
    }
    return out;
  }

  const api = { rng, randInt, shuffle, sample, range, sequence };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Common = api;
})(typeof self !== 'undefined' ? self : this);
