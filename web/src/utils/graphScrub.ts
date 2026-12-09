/** Pure index math for the stats graph scrubber. */
export function indexFromRatio(ratio: number, length: number): number {
  if (length <= 0) return -1
  if (length === 1) return 0
  const clamped = Math.max(0, Math.min(1, ratio))
  return Math.round(clamped * (length - 1))
}

/** Index of the point closest to `time` in an ascending time series. */
export function indexForTime(times: number[], time: number): number {
  if (times.length === 0) return -1
  let lo = 0
  let hi = times.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] < time) lo = mid + 1
    else hi = mid
  }
  // `lo` is the first point at or after `time`; the previous one may be closer.
  if (lo > 0 && Math.abs(times[lo - 1] - time) <= Math.abs(times[lo] - time)) return lo - 1
  return lo
}
