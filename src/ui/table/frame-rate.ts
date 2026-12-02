/**
 * Frame-rate utility for low-power mode detection (R38.6)
 */

/**
 * Checks if the frame rate has been below 40 FPS for 3 seconds.
 *
 * Returns true when the last 3 seconds of frame times average below 40 FPS.
 * Returns false for empty arrays or when less than 3 seconds of data is available.
 */
export function shouldGoLowPower(frameTimes: number[]): boolean {
  if (frameTimes.length === 0) return false;

  const targetSeconds = 3;
  let timeSum = 0;
  let frameCount = 0;

  // Walk from the end of the array, summing dt until we reach 3 seconds
  for (let i = frameTimes.length - 1; i >= 0; i--) {
    const dt = frameTimes[i]!;
    timeSum += dt;
    frameCount++;

    if (timeSum >= targetSeconds - 1e-9) {
      break;
    }
  }

  // If the whole array covers less than 3 seconds, return false
  if (timeSum < targetSeconds - 1e-9) return false;

  // Calculate average FPS: frames / time
  const avgFps = frameCount / timeSum;

  return avgFps < 40;
}
