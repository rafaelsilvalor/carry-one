/** The day in the calendar of whoever plays. It grows by 1 at each local midnight, on any device. */
export function calendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}
