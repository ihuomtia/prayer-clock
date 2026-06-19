import { PrayerProvider, addMinutes, buildPrayerDay, formatIsoDate, getOffsetMilliseconds } from "./PrayerProvider.js";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export class AdhanProvider extends PrayerProvider {
  async getPrayerTimes(location, date, options = {}) {
    const language = options.language ?? "ar";
    const dateString = formatIsoDate(date, location.timezone);
    const baseUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12, 0, 0);
    const dayOfYear = getDayOfYear(date);
    const timezoneOffsetHours = getOffsetMilliseconds(new Date(baseUtc), location.timezone) / 3_600_000;
    const declination = solarDeclination(dayOfYear);
    const eqTime = equationOfTime(dayOfYear);
    const noonMinutes = 720 - 4 * location.lng - eqTime + timezoneOffsetHours * 60;

    const sunriseMinutes = solarTimeForAngle(location.lat, declination, noonMinutes, -0.833, true);
    const sunsetMinutes = solarTimeForAngle(location.lat, declination, noonMinutes, -0.833, false);
    const fajrMinutes = solarTimeForAngle(location.lat, declination, noonMinutes, -18, true);
    const ishaMinutes = solarTimeForAngle(location.lat, declination, noonMinutes, -17, false);
    const asrMinutes = solarTimeForAsr(location.lat, declination, noonMinutes);

    const prayerTimes = {
      fajr: toUtcDate(dateString, fajrMinutes, location.timezone),
      sunrise: toUtcDate(dateString, sunriseMinutes, location.timezone),
      duhr: toUtcDate(dateString, noonMinutes, location.timezone),
      asr: toUtcDate(dateString, asrMinutes, location.timezone),
      maghrib: toUtcDate(dateString, sunsetMinutes, location.timezone),
      isha: toUtcDate(dateString, ishaMinutes, location.timezone),
    };

    return buildPrayerDay({
      dateString,
      language,
      prayerTimes,
      duha: {
        start: addMinutes(prayerTimes.sunrise, 20),
        end: addMinutes(prayerTimes.duhr, -15),
      },
      qiyam: {
        start: prayerTimes.isha,
        end: prayerTimes.fajr,
      },
    });
  }
}

function getDayOfYear(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const current = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor((current - start) / 86_400_000);
}

function solarDeclination(dayOfYear) {
  return 23.45 * Math.sin(((360 / 365) * (284 + dayOfYear)) * DEG_TO_RAD);
}

function equationOfTime(dayOfYear) {
  const b = ((360 / 365) * (dayOfYear - 81)) * DEG_TO_RAD;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

function solarTimeForAngle(latitude, declination, noonMinutes, angle, isMorning) {
  const latRad = latitude * DEG_TO_RAD;
  const decRad = declination * DEG_TO_RAD;
  const angleRad = angle * DEG_TO_RAD;
  const cosHourAngle = (Math.sin(angleRad) - Math.sin(latRad) * Math.sin(decRad)) / (Math.cos(latRad) * Math.cos(decRad));
  const bounded = Math.min(1, Math.max(-1, cosHourAngle));
  const hourAngle = Math.acos(bounded) * RAD_TO_DEG;
  return noonMinutes + (isMorning ? -hourAngle * 4 : hourAngle * 4);
}

function solarTimeForAsr(latitude, declination, noonMinutes) {
  const latRad = latitude * DEG_TO_RAD;
  const decRad = declination * DEG_TO_RAD;
  const angle = Math.atan(1 / (1 + Math.tan(Math.abs(latRad - decRad))));
  const cosHourAngle = (Math.sin(angle) - Math.sin(latRad) * Math.sin(decRad)) / (Math.cos(latRad) * Math.cos(decRad));
  const bounded = Math.min(1, Math.max(-1, cosHourAngle));
  const hourAngle = Math.acos(bounded) * RAD_TO_DEG;
  return noonMinutes + hourAngle * 4;
}

function toUtcDate(dateString, minutes, timeZone) {
  const normalized = normalizeMinutes(minutes);
  const [year, month, day] = dateString.split("-").map(Number);
  const hour = Math.floor(normalized / 60);
  const minute = Math.round(normalized % 60);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset = getOffsetMilliseconds(new Date(utcGuess), timeZone);
  return new Date(utcGuess - offset);
}

function normalizeMinutes(value) {
  let minutes = value;
  while (minutes < 0) {
    minutes += 1440;
  }
  while (minutes >= 1440) {
    minutes -= 1440;
  }
  return minutes;
}
