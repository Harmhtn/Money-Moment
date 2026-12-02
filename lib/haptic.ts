export function haptic(pattern: number | number[] = 12): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // iOS Safari negeert trillen. De animatie blijft.
  }
}
