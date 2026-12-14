export const glide = 'cubic-bezier(.32,0,.15,1)';
export const settle = 'cubic-bezier(.32,.02,.21,1.085)';

export function canAnimate() {
  return !document.hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Always hand control back to the live DOM. Never leave a filled animation
// covering a later tick, preference change or interaction.
export function animate(element: Element, frames: Keyframe[], duration: number, easing = glide) {
  if (!canAnimate()) return;
  const animation = element.animate(frames, { duration, easing });
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cancel = () => animation.cancel();
  preference.addEventListener('change', cancel);
  document.addEventListener('visibilitychange', cancel);
  const cleanup = () => {
    preference.removeEventListener('change', cancel);
    document.removeEventListener('visibilitychange', cancel);
  };
  animation.finished.then(cleanup, cleanup);
  return animation;
}
