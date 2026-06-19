export class ClockEngine {
  compute(todayPrayerDay, tomorrowPrayerDay, now = new Date(), options = {}) {
    const prayers = todayPrayerDay.prayers;
    const todayFajr = prayers[0].time;
    const tomorrowFajr = tomorrowPrayerDay.prayers[0].time;
    const cycleDuration = tomorrowFajr.getTime() - todayFajr.getTime();
    const cycleFraction = clamp((now.getTime() - todayFajr.getTime()) / cycleDuration, 0, 1);
    const { prevPrayer, nextPrayer } = getPrayerWindow(prayers, tomorrowPrayerDay.prayers[0], now);
    const periodFraction = clamp(
      (now.getTime() - prevPrayer.time.getTime()) / (nextPrayer.time.getTime() - prevPrayer.time.getTime()),
      0,
      1,
    );
    const dialSpacing = options.dialSpacing ?? "uniform";
    const secondsMode = options.secondsMode ?? "smooth";
    const prayerMarkers = getDialMarkers(prayers, todayFajr, tomorrowFajr, dialSpacing);
    const markerAngles = Object.fromEntries(prayerMarkers.map((marker) => [marker.name, marker.angle]));

    return {
      primaryAngle: cycleFraction * 360,
      periodAngle: periodFraction * 360,
      secondsAngle: getSecondsAngle(now, secondsMode),
      currentPrayer: prevPrayer.name,
      nextPrayer: nextPrayer.name,
      timeToNext: Math.max(0, nextPrayer.time.getTime() - now.getTime()),
      cycleFraction,
      duhaActive: withinRange(now, todayPrayerDay.duha),
      qiyamActive: now >= prayers[5].time && now < tomorrowPrayerDay.prayers[0].time,
      prayerMarkers,
      markerAngles,
      dialSpacing,
      secondsMode,
      prevPrayer,
      nextPrayerObject: nextPrayer,
      periodFraction,
    };
  }
}

export function getDialMarkers(prayers, todayFajr, tomorrowFajr, dialSpacing = "uniform") {
  const cycleDuration = tomorrowFajr.getTime() - todayFajr.getTime();

  return prayers.map((prayer, index) => {
    const angle = dialSpacing === "proportional"
      ? clamp(((prayer.time.getTime() - todayFajr.getTime()) / cycleDuration) * 360, 0, 360)
      : index * 60;

    return {
      name: prayer.name,
      angle,
    };
  });
}

function getPrayerWindow(prayers, tomorrowFajr, now) {
  const timeline = [...prayers, tomorrowFajr];

  for (let index = 0; index < timeline.length - 1; index += 1) {
    const current = timeline[index];
    const next = timeline[index + 1];
    if (now >= current.time && now < next.time) {
      return { prevPrayer: current, nextPrayer: next };
    }
  }

  return {
    prevPrayer: prayers[0],
    nextPrayer: prayers[1],
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function withinRange(now, range) {
  return now >= range.start && now <= range.end;
}

function getSecondsAngle(now, secondsMode) {
  if (secondsMode === "tick") {
    return now.getSeconds() * 6;
  }

  return (now.getSeconds() + now.getMilliseconds() / 1000) * 6;
}
