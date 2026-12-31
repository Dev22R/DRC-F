/** Subtle mobile haptic feedback helpers (safe no-op on unsupported devices). */
export function hapticTap() {
  try {
    navigator?.vibrate?.(12);
  } catch {
    // ignore
  }
}

export function hapticHold() {
  try {
    navigator?.vibrate?.(25);
  } catch {
    // ignore
  }
}

export function hapticSuccess() {
  try {
    navigator?.vibrate?.([15, 40, 20]);
  } catch {
    // ignore
  }
}
