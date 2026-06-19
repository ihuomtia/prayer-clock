import { PrayerProvider, addMinutes, buildPrayerDay, formatIsoDate, zonedTimeToUtc } from "./PrayerProvider.js";

export class AladhanProvider extends PrayerProvider {
  constructor(fetchImpl = window.fetch.bind(window)) {
    super();
    this.fetchImpl = fetchImpl;
  }

  getCacheKey(location, date, method) {
    return `prayerclock.timings.${formatIsoDate(date, "UTC")}.${location.lat.toFixed(4)}.${location.lng.toFixed(4)}.${method}`;
  }

  async getPrayerTimes(location, date, options = {}) {
    const method = options.method ?? 2;
    const language = options.language ?? "ar";
    const dateString = formatIsoDate(date, location.timezone);
    const cacheKey = this.getCacheKey(location, date, method);
    const cached = sessionStorage.getItem(cacheKey);

    if (cached) {
      return JSON.parse(cached, revivePrayerDay);
    }

    const [day, month, year] = dateString.split("-");
    const endpoint = new URL(`https://api.aladhan.com/v1/timings/${day}-${month}-${year}`);
    endpoint.searchParams.set("latitude", String(location.lat));
    endpoint.searchParams.set("longitude", String(location.lng));
    endpoint.searchParams.set("method", String(method));
    endpoint.searchParams.set("timezonestring", location.timezone);

    const response = await this.fetchImpl(endpoint, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Aladhan request failed with status ${response.status}`);
    }

    const payload = await response.json();
    const timings = payload?.data?.timings;
    if (!timings) {
      throw new Error("Aladhan response missing timings");
    }

    const prayerTimes = {
      fajr: zonedTimeToUtc(dateString, cleanTime(timings.Fajr), location.timezone),
      sunrise: zonedTimeToUtc(dateString, cleanTime(timings.Sunrise), location.timezone),
      duhr: zonedTimeToUtc(dateString, cleanTime(timings.Dhuhr), location.timezone),
      asr: zonedTimeToUtc(dateString, cleanTime(timings.Asr), location.timezone),
      maghrib: zonedTimeToUtc(dateString, cleanTime(timings.Maghrib), location.timezone),
      isha: zonedTimeToUtc(dateString, cleanTime(timings.Isha), location.timezone),
    };

    const prayerDay = buildPrayerDay({
      dateString,
      language,
      prayerTimes,
      duha: {
        start: addMinutes(prayerTimes.sunrise, 20),
        end: addMinutes(prayerTimes.duhr, -15),
      },
      qiyam: {
        start: addMinutes(prayerTimes.isha, 0),
        end: prayerTimes.fajr,
      },
    });

    sessionStorage.setItem(cacheKey, JSON.stringify(prayerDay));
    return prayerDay;
  }
}

function cleanTime(value) {
  return value.slice(0, 5);
}

function revivePrayerDay(_key, value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value);
  }

  return value;
}
