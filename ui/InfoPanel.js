import { PRAYER_META, getLabel, toTimeString } from "../prayer/PrayerProvider.js";

export class InfoPanel {
  constructor(dialRenderer) {
    this.dialRenderer = dialRenderer;
  }

  render(engineOutput, settings, location) {
    const prevLabel = labelFor(engineOutput.currentPrayer, settings.labelLang);
    const nextLabel = labelFor(engineOutput.nextPrayer, settings.labelLang);
    this.dialRenderer.updateCenterDisplay(toTimeString(new Date(), location.timezone), settings);
    this.dialRenderer.updateInfo(`${prevLabel} \u2192 ${nextLabel}`, `in ${formatCountdown(engineOutput.timeToNext)}`);
  }
}

function labelFor(name, labelLang) {
  const meta = PRAYER_META.find((entry) => entry.name === name);
  if (!meta) {
    return name;
  }

  if (labelLang === "en") {
    return getLabel(meta, "en");
  }

  if (labelLang === "both") {
    return `${getLabel(meta, "ar")} / ${getLabel(meta, "en")}`;
  }

  return getLabel(meta, "ar");
}

function formatCountdown(milliseconds) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0 && minutes === 0) {
    return "<1m";
  }

  if (hours === 0) {
    return `${minutes}m`;
  }

  if (minutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${minutes}m`;
}
