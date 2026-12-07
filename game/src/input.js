// Harbor Cup Soccer — keyboard + mouse state.
// Tracks held keys, the mouse position, and edge-triggered actions
// (pass, pause, restart, mute) so the game logic never reads the DOM.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since last consume
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };

  const codeOf = (e) => e.code;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function mousePos(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  }
  function onMouseMove(e) {
    mousePos(e);
  }
  function onMouseDown(e) {
    mousePos(e);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    // Movement vector from WASD or arrow keys, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (held('KeyA', 'ArrowLeft')) x -= 1;
      if (held('KeyD', 'ArrowRight')) x += 1;
      if (held('KeyW', 'ArrowUp')) y -= 1;
      if (held('KeyS', 'ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const n = Math.hypot(x, y);
        x /= n;
        y /= n;
      }
      return { x, y };
    },
    sprinting() {
      return held('ShiftLeft', 'ShiftRight');
    },
    // Edge-triggered: true once per physical press.
    passPressed() {
      return pressed.has('Space') || pressed.has('KeyK');
    },
    shootKeyHeld() {
      return held('KeyJ', 'Enter');
    },
    shootKeyPressed() {
      return pressed.has('KeyJ') || pressed.has('Enter');
    },
    pausePressed() {
      return pressed.has('KeyP');
    },
    restartPressed() {
      return pressed.has('KeyR');
    },
    mutePressed() {
      return pressed.has('KeyM');
    },
    mouse,
    // Call at the end of each step so edges fire exactly once.
    endStep() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
