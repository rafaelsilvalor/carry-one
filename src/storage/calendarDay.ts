/**
 * The day in the calendar of whoever plays. It grows by 1 at each local midnight, on any device. Never
 * negative, as it would be west of Greenwich with a clock that starts again in 1970.
 */
export function calendarDay(date: Date): number {
  return Math.max(0, Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}
