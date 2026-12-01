// Emberwood — keyboard and mouse. WASD or arrows to walk, E to work the
// land, click to swing the axe, 1-5 to craft and eat, Enter to begin.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    gather: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
    pressedKeys: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'gather',
};

/** Wire the listeners onto the window and the canvas; returns a detach fn. */
export function attachInput(input, canvas) {
  function onKeyDown(event) {
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
    }
    input.pressedKeys.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseDown = true;
    input.clicked = true;
  }
  function onMouseUp() {
    input.mouseDown = false;
  }
  function onBlur() {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.gather = false;
    input.mouseDown = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
  };
}

/** True once for the frame the key went down; call after reading it. */
export function wasPressed(input, code) {
  return input.pressedKeys.has(code);
}

/** Clear the per-frame presses; call once per frame after the game reads them. */
export function endFrame(input) {
  input.pressedKeys.clear();
  input.clicked = false;
}

/** The mouse position in canvas pixels, scaled for the canvas backing store. */
export function mouseInCanvas(input, canvas) {
  const scaleX = canvas.width / canvas.clientWidth;
  const scaleY = canvas.height / canvas.clientHeight;
  return { x: input.mouseX * scaleX, y: input.mouseY * scaleY };
}
