export class PrayerProvider {
  async getPrayerTimes(_location, _date, _options = {}) {
    throw new Error("PrayerProvider#getPrayerTimes must be implemented");
  }
}

export const PRAYER_META = [
  { name: "fajr", labelAr: "فجر", labelEn: "Fajr" },
  { name: "sunrise", labelAr: "شروق", labelEn: "Sunrise" },
  { name: "duhr", labelAr: "ظهر", labelEn: "Duhr" },
  { name: "asr", labelAr: "عصر", labelEn: "Asr" },
  { name: "maghrib", labelAr: "مغرب", labelEn: "Maghrib" },
  { name: "isha", labelAr: "عشاء", labelEn: "Isha" },
];

const TWO_DIGITS = new Intl.NumberFormat("en-US", {
  minimumIntegerDigits: 2,
  useGrouping: false,
});

export function formatIsoDate(date, timeZone = "UTC") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function getOffsetMilliseconds(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );

  return asUtc - date.getTime();
}

export function zonedTimeToUtc(dateString, timeString, timeZone) {
  const [year, month, day] = dateString.split("-").map(Number);
  const [hour, minute] = timeString.split(":").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset = getOffsetMilliseconds(new Date(utcGuess), timeZone);
  return new Date(utcGuess - offset);
}

export function getLabel(meta, language) {
  return language === "ar" ? meta.labelAr : meta.labelEn;
}

export function buildPrayerDay({ dateString, language, prayerTimes, duha, qiyam }) {
  const prayers = PRAYER_META.map((meta) => ({
    name: meta.name,
    label: getLabel(meta, language),
    time: prayerTimes[meta.name],
  }));

  return {
    date: dateString,
    prayers,
    duha,
    qiyam,
  };
}

export function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60_000);
}

export function toTimeString(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${TWO_DIGITS.format(Number(map.hour))}:${TWO_DIGITS.format(Number(map.minute))}`;
}
