import { DIGEST_SLOTS, TIMEZONE } from "./config.js";

export function zonedParts(date = new Date(), timeZone = TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

export function digestDue(state, now = new Date()) {
  const local = zonedParts(now);
  for (const slot of DIGEST_SLOTS) {
    const key = `${local.date}:${slot.id}`;
    if (state.digests?.[key]) continue;
    if (local.hour > slot.hour || (local.hour === slot.hour && local.minute >= 0)) {
      const next = DIGEST_SLOTS[DIGEST_SLOTS.indexOf(slot) + 1];
      const limitHour = next ? next.hour : 24;
      if (local.hour < limitHour) return { ...slot, key, date: local.date };
    }
  }
  return null;
}

export function digestWindowStart(slot, now = new Date()) {
  const local = zonedParts(now);
  const previousHour = slot.id === "morning" ? 21 : slot.id === "afternoon" ? 8 : 14;
  const dayShift = slot.id === "morning" ? -1 : 0;
  const utcGuess = Date.parse(`${local.date}T00:00:00+05:00`) + dayShift * 864e5 + previousHour * 36e5;
  return new Date(utcGuess);
}

export function formatUzbekDate(date = new Date()) {
  const months = [
    "yanvar",
    "fevral",
    "mart",
    "aprel",
    "may",
    "iyun",
    "iyul",
    "avgust",
    "sentabr",
    "oktabr",
    "noyabr",
    "dekabr",
  ];
  const local = zonedParts(date);
  const [, month, day] = local.date.split("-");
  return `${Number(day)}-${months[Number(month) - 1]}`;
}
