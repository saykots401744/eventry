import { format, formatDistance, isAfter, isBefore } from "date-fns";

export function formatEventDate(date: string | Date): string {
  return format(new Date(date), "EEEE, MMMM d, yyyy");
}

export function formatEventTime(date: string | Date): string {
  return format(new Date(date), "h:mm a");
}

export function formatEventDateRange(start: string | Date, end: string | Date): string {
  const s = new Date(start);
  const e = new Date(end);
  if (format(s, "yyyy-MM-dd") === format(e, "yyyy-MM-dd")) {
    return `${format(s, "MMMM d, yyyy")} · ${format(s, "h:mm a")} – ${format(e, "h:mm a")}`;
  }
  return `${format(s, "MMM d")} – ${format(e, "MMM d, yyyy")}`;
}

export function formatRelative(date: string | Date): string {
  return formatDistance(new Date(date), new Date(), { addSuffix: true });
}

export function isUpcoming(date: string | Date): boolean {
  return isAfter(new Date(date), new Date());
}

export function isPast(date: string | Date): boolean {
  return isBefore(new Date(date), new Date());
}
