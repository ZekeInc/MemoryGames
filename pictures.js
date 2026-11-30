// The pictures the games share (Pairs' cards, What's missing, Where was it):
// 24 × 24 SVG shapes, one per picture number, coloured with --m0 to --m7.
// Plain data with no DOM code, so logic files can require() it in Node for
// COUNT.
(function (root) {
  'use strict';

  const SHAPES = [
    '<circle cx="12" cy="12" r="8"/>',
    '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>',
    '<path d="M12 3.5 21 19.5H3Z"/>',
    '<path d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/>',
    '<path d="m12 2.5 2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7Z"/>',
    '<path d="M12 20.5S3.5 15.4 3.5 9.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1c0 6-8.5 11.1-8.5 11.1Z"/>',
    '<path d="m12 2.5 8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5Z"/>',
    '<path d="M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9Z"/>',
    '<path d="M15.5 2.5a9.5 9.5 0 1 0 6 15.6A8 8 0 0 1 15.5 2.5Z"/>',
    '<path d="M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13Z"/>',
    '<path d="M12 2.5s7.5 8 7.5 12.5a7.5 7.5 0 0 1-15 0C4.5 10.5 12 2.5 12 2.5Z"/>',
    '<path fill-rule="evenodd" d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 4.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"/>',
    '<circle cx="12" cy="7" r="4.3"/><circle cx="7" cy="12" r="4.3"/><circle cx="17" cy="12" r="4.3"/><circle cx="12" cy="17" r="4.3"/><circle cx="12" cy="12" r="3"/>',
    '<path d="m12 2.5 8.5 8.5h-5.2v10H8.7V11H3.5Z"/>',
    '<path d="m12 2.5 9.5 6.9-3.6 11.1H6.1L2.5 9.4Z"/>',
  ];
  // Names for screen readers, in the same order.
  const NAMES = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'hexagon', 'cross',
    'moon', 'lightning', 'drop', 'ring', 'flower', 'arrow', 'pentagon'];
  const COLOURS = 8;   // --m0 to --m7: picture n uses colour n % 8

  // The picture as SVG markup, filled with its colour (style.css: `svg { fill: var(--c) }`).
  const svg = (picture) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true" style="--c: var(--m${picture % COLOURS})">${SHAPES[picture]}</svg>`;

  const api = { COUNT: SHAPES.length, SHAPES, NAMES, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pictures = api;
})(typeof self !== 'undefined' ? self : this);
