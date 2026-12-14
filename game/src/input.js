// input.js — keyboard and mouse, translated into game verbs.
// Hold (Space or mouse button) charges the cast and reels the fish;
// a tap at the bite sets the hook. Number and letter keys pick spot and bait.

export function attachInput(canvas, verbs) {
  let holding = false;

  const press = (source) => {
    if (holding) return;
    holding = true;
    verbs.onPress(source);
  };
  const release = (source) => {
    if (!holding) return;
    holding = false;
    verbs.onRelease(source);
  };

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    press('mouse');
  });
  canvas.addEventListener('pointerup', () => release('mouse'));
  canvas.addEventListener('pointercancel', () => release('mouse'));
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    verbs.onAim(
      (event.clientX - rect.left) * (canvas.width / rect.width),
      (event.clientY - rect.top) * (canvas.height / rect.height),
    );
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      press('key');
    } else if (key === '1' || key === '2' || key === '3') {
      verbs.onSpot(Number(key) - 1);
    } else if (key === 'q' || key === 'w' || key === 'e') {
      verbs.onBait(key);
    } else if (key === 's') {
      verbs.onSell();
    } else if (key === 'm') {
      verbs.onMute();
    } else if (key === 'r') {
      verbs.onRestart();
    } else if (key === 'l') {
      verbs.onToggleLog();
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'enter') release('key');
  });
  window.addEventListener('blur', () => release('blur'));

  return { isHolding: () => holding };
}
