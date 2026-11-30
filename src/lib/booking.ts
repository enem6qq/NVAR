import { BOOKING } from "./constants";

export type Slot = { iso: string; time: string; taken: boolean };
export type Day = { date: string; weekday: number; closed: boolean; slots: Slot[] };

// Ortszeit Sulaimaniyya = UTC+3 (keine Sommerzeit)
export const baghdadToday = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
export const slotIso = (date: string, time: string) => `${date}T${time}:00+03:00`;

export function buildDays(booked: string[]): Day[] {
  const taken = new Set(booked);
  const start = new Date(`${baghdadToday()}T00:00:00Z`);
  const out: Day[] = [];
  for (let i = 1; i <= BOOKING.daysAhead; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const date = d.toISOString().slice(0, 10);
    const weekday = d.getUTCDay();
    const closed = BOOKING.closedWeekdays.includes(weekday);
    out.push({
      date,
      weekday,
      closed,
      slots: closed ? [] : BOOKING.slots.map((time) => ({ time, iso: slotIso(date, time), taken: taken.has(slotIso(date, time)) })),
    });
  }
  return out;
}

export function isBookable(iso: string, booked: string[]) {
  return buildDays(booked).some((d) => d.slots.some((s) => s.iso === iso && !s.taken));
}
