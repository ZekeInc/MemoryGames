// Forgiving mode switch (the heart button next to the theme button), for every
// game. On: after a mistake you can try again and keep playing, but your score
// for best results stops at the first mistake. Off: a mistake ends the game.
// On by default; the choice is saved on the device, like the theme.
// Games read it with Forgiving.isOn() when a mistake happens, and can listen
// for the `forgivingchange` event on `window` to tell the player.
(function () {
  'use strict';

  const KEY = 'forgiving';
  const button = document.getElementById('forgiving-toggle');

  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage unavailable: keep the default */ }

  // Pressed (filled heart) = forgiving mode is on.
  function show() {
    button.setAttribute('aria-pressed', String(on));
    const label = `Forgiving mode: ${on ? 'on' : 'off'}`;
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  show();

  button.addEventListener('click', () => {
    on = !on;
    show();
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    window.dispatchEvent(new CustomEvent('forgivingchange', { detail: on }));
  });

  window.Forgiving = { isOn: () => on };
})();
