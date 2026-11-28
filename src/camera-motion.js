// Exact critically damped motion: continuous velocity, no overshoot, and the
// same response at different frame rates. Camera motion can continue on pause.
export function easeCamera(state, target, frequency, dt) {
  if (dt <= 0) return state.value;
  const offset = state.value - target;
  const impulse = state.velocity + frequency * offset;
  const decay = Math.exp(-frequency * dt);
  state.value = target + (offset + impulse * dt) * decay;
  state.velocity = (state.velocity - frequency * impulse * dt) * decay;
  return state.value;
}

// Reach 90% of a new look direction in about half a second, without overshoot.
export const lookResponse = 7.5;
// Keep finger tracking quick, then give the return to neutral a softer landing.
export const touchReleaseResponse = 4.8;
export const zoomLimits = { min: Math.log(.86), max: Math.log(1.24) };
export const defaultZoom = zoomLimits.min;
export function clampZoom(value) {
  return Math.max(zoomLimits.min, Math.min(zoomLimits.max, value));
}
