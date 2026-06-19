import { ClockEngine } from "./engine/ClockEngine.js";
import { LocationResolver } from "./location/LocationResolver.js";
import { AdhanProvider } from "./prayer/AdhanProvider.js";
import { AladhanProvider } from "./prayer/AladhanProvider.js";
import { DialRenderer } from "./ui/DialRenderer.js";
import { HandRenderer } from "./ui/HandRenderer.js";
import { InfoPanel } from "./ui/InfoPanel.js";
import { SettingsDrawer } from "./ui/SettingsDrawer.js";

const STORAGE_KEYS = {
  legacySettings: "prayerclock.settings",
  method: "prayerclock.method",
  showTimes: "prayerclock.showTimes",
  labelLang: "prayerclock.labelLang",
  dialSpacing: "prayerclock.dialSpacing",
  secondsMode: "prayerclock.secondsMode",
  showDigitalClock: "prayerclock.showDigitalClock",
  showInfoOverlay: "prayerclock.showInfoOverlay",
  overlays: "prayerclock.overlays",
};

const defaultSettings = {
  method: 2,
  labelLang: "ar",
  dialSpacing: "uniform",
  secondsMode: "smooth",
  showPrayerTimes: false,
  showDigitalClock: false,
  showInfoOverlay: true,
  overlays: {
    duha: true,
    qiyam: true,
  },
};

const state = {
  settings: loadSettings(),
  location: null,
  todayPrayerDay: null,
  tomorrowPrayerDay: null,
  engineOutput: null,
  providerName: "Loading",
};

const body = document.body;
const appShell = document.querySelector("#app-shell");
const clockStage = document.querySelector("#clock-stage");
const statusNode = document.querySelector("#app-status");
const resolver = new LocationResolver();
const clockEngine = new ClockEngine();
const remoteProvider = new AladhanProvider();
const fallbackProvider = new AdhanProvider();
const dialRenderer = new DialRenderer(document.querySelector("#clock-root"));
const handRenderer = new HandRenderer(dialRenderer);
const infoPanel = new InfoPanel(dialRenderer);
const settingsDrawer = new SettingsDrawer(
  document.querySelector("#settings-drawer"),
  document.querySelector("#settings-toggle"),
  async (patch) => {
    markActivity();

    if (patch.toggleFullscreen) {
      await toggleFullscreen();
      settingsDrawer.render(getDrawerState());
      return;
    }

    if (patch.useBrowserLocation) {
      try {
        const coords = await resolver.requestBrowserLocation();
        state.location = resolver.save({
          lat: coords.latitude,
          lng: coords.longitude,
          city: "Current location",
          country: state.location?.country || "",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        });
        notify("Browser location updated.");
      } catch {
        notify("Browser location was unavailable.");
      }
    } else {
      state.settings = {
        method: patch.method,
        labelLang: patch.labelLang,
        dialSpacing: patch.dialSpacing,
        secondsMode: patch.secondsMode,
        showPrayerTimes: patch.showPrayerTimes,
        showDigitalClock: patch.showDigitalClock,
        showInfoOverlay: patch.showInfoOverlay,
        overlays: patch.overlays,
      };
      saveSettings(state.settings);
      state.location = resolver.save({
        ...state.location,
        ...patch.location,
      });
      notify("Settings updated.");
    }

    settingsDrawer.render(getDrawerState());
    await hydratePrayerDays();
    renderFrame();
  },
);

await bootstrap();

async function bootstrap() {
  bindInactivityEvents();
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  state.location = await resolver.resolve();
  settingsDrawer.render(getDrawerState());
  dialRenderer.mount(
    {
      date: "",
      prayers: [],
      duha: { start: new Date(), end: new Date() },
      qiyam: { start: new Date(), end: new Date() },
    },
    state.settings,
    state.location,
  );
  await hydratePrayerDays();
  markActivity();
  startLoop();
}

async function hydratePrayerDays() {
  const now = new Date();
  const provider = navigator.onLine ? remoteProvider : fallbackProvider;
  const baseDate = getTimezoneNoon(now, state.location.timezone);
  const yesterday = addDays(baseDate, -1);
  const tomorrow = addDays(baseDate, 1);

  try {
    const currentDay = await provider.getPrayerTimes(state.location, baseDate, state.settings);
    const nextDay = await provider.getPrayerTimes(state.location, tomorrow, state.settings);

    if (now < currentDay.prayers[0].time) {
      state.todayPrayerDay = await provider.getPrayerTimes(state.location, yesterday, state.settings);
      state.tomorrowPrayerDay = currentDay;
    } else {
      state.todayPrayerDay = currentDay;
      state.tomorrowPrayerDay = nextDay;
    }

    state.providerName = provider instanceof AladhanProvider ? "Aladhan API" : "Local fallback";
  } catch (error) {
    console.warn("Remote prayer fetch failed, falling back to local calculator.", error);
    const currentDay = await fallbackProvider.getPrayerTimes(state.location, baseDate, state.settings);
    const nextDay = await fallbackProvider.getPrayerTimes(state.location, tomorrow, state.settings);

    if (now < currentDay.prayers[0].time) {
      state.todayPrayerDay = await fallbackProvider.getPrayerTimes(state.location, yesterday, state.settings);
      state.tomorrowPrayerDay = currentDay;
    } else {
      state.todayPrayerDay = currentDay;
      state.tomorrowPrayerDay = nextDay;
    }

    state.providerName = "Local fallback";
    notify("Using local calculation fallback.");
  }

  state.engineOutput = clockEngine.compute(state.todayPrayerDay, state.tomorrowPrayerDay, new Date(), state.settings);
  dialRenderer.updatePrayerDay(state.todayPrayerDay, state.settings, state.location, state.engineOutput);
}

function startLoop() {
  const tick = () => {
    renderFrame();
    if (shouldRollover()) {
      hydratePrayerDays().catch((error) => console.error(error));
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function renderFrame() {
  if (!state.todayPrayerDay || !state.tomorrowPrayerDay || !state.location) {
    return;
  }

  const engineOutput = clockEngine.compute(state.todayPrayerDay, state.tomorrowPrayerDay, new Date(), state.settings);
  state.engineOutput = engineOutput;
  handRenderer.update(engineOutput);
  infoPanel.render(engineOutput, state.settings, state.location);
}

function shouldRollover() {
  return state.tomorrowPrayerDay && new Date() > state.tomorrowPrayerDay.prayers[0].time;
}

function bindInactivityEvents() {
  const onActivity = () => markActivity();
  window.addEventListener("mousemove", onActivity, { passive: true });
  window.addEventListener("mousedown", onActivity, { passive: true });
  window.addEventListener("touchstart", onActivity, { passive: true });
  window.addEventListener("keydown", onActivity);
}

function handleFullscreenChange() {
  settingsDrawer.render(getDrawerState());
  notify(isFullscreen() ? "Entered fullscreen." : "Exited fullscreen.");
}

function markActivity() {
  appShell.classList.remove("ui-idle", "info-idle");
  body.classList.remove("hide-cursor");

  window.clearTimeout(markActivity.uiTimer);
  window.clearTimeout(markActivity.infoTimer);

  markActivity.uiTimer = window.setTimeout(() => {
    if (!settingsDrawer.isOpen) {
      appShell.classList.add("ui-idle");
      body.classList.add("hide-cursor");
    }
  }, 3000);

  markActivity.infoTimer = window.setTimeout(() => {
    if (!settingsDrawer.isOpen) {
      appShell.classList.add("info-idle");
    }
  }, 5000);
}

function loadSettings() {
  try {
    const legacy = JSON.parse(localStorage.getItem(STORAGE_KEYS.legacySettings) || "null");
    const overlays = JSON.parse(localStorage.getItem(STORAGE_KEYS.overlays) || "null");

    return {
      method: Number(localStorage.getItem(STORAGE_KEYS.method) || legacy?.method || defaultSettings.method),
      labelLang: localStorage.getItem(STORAGE_KEYS.labelLang) || legacy?.labelLang || legacy?.language || defaultSettings.labelLang,
      dialSpacing: localStorage.getItem(STORAGE_KEYS.dialSpacing) || legacy?.dialSpacing || defaultSettings.dialSpacing,
      secondsMode: localStorage.getItem(STORAGE_KEYS.secondsMode) || legacy?.secondsMode || defaultSettings.secondsMode,
      showPrayerTimes: parseBoolean(localStorage.getItem(STORAGE_KEYS.showTimes), legacy?.showPrayerTimes ?? false),
      showDigitalClock: parseBoolean(localStorage.getItem(STORAGE_KEYS.showDigitalClock), legacy?.showDigitalClock ?? defaultSettings.showDigitalClock),
      showInfoOverlay: parseBoolean(localStorage.getItem(STORAGE_KEYS.showInfoOverlay), legacy?.showInfoOverlay ?? defaultSettings.showInfoOverlay),
      overlays: {
        duha: overlays?.duha ?? legacy?.overlays?.duha ?? defaultSettings.overlays.duha,
        qiyam: overlays?.qiyam ?? legacy?.overlays?.qiyam ?? defaultSettings.overlays.qiyam,
      },
    };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEYS.method, String(settings.method));
  localStorage.setItem(STORAGE_KEYS.showTimes, String(settings.showPrayerTimes));
  localStorage.setItem(STORAGE_KEYS.showDigitalClock, String(settings.showDigitalClock));
  localStorage.setItem(STORAGE_KEYS.showInfoOverlay, String(settings.showInfoOverlay));
  localStorage.setItem(STORAGE_KEYS.labelLang, settings.labelLang);
  localStorage.setItem(STORAGE_KEYS.dialSpacing, settings.dialSpacing);
  localStorage.setItem(STORAGE_KEYS.secondsMode, settings.secondsMode);
  localStorage.setItem(STORAGE_KEYS.overlays, JSON.stringify(settings.overlays));
  localStorage.setItem(STORAGE_KEYS.legacySettings, JSON.stringify(settings));
}

function parseBoolean(value, fallback) {
  if (value === null || value === undefined) {
    return fallback;
  }

  return value === "true";
}

function notify(message) {
  statusNode.textContent = message;
  statusNode.classList.add("visible");
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => statusNode.classList.remove("visible"), 2200);
}

function getDrawerState() {
  return {
    settings: state.settings,
    location: state.location,
    isFullscreen: isFullscreen(),
    fullscreenSupported: Boolean(clockStage?.requestFullscreen),
  };
}

function isFullscreen() {
  return document.fullscreenElement === clockStage;
}

async function toggleFullscreen() {
  if (!clockStage?.requestFullscreen) {
    notify("Fullscreen is unavailable.");
    return;
  }

  try {
    if (isFullscreen()) {
      await document.exitFullscreen();
    } else {
      await clockStage.requestFullscreen();
    }
  } catch (error) {
    console.error("Fullscreen toggle failed.", error);
    notify("Fullscreen request failed.");
  }
}

function getTimezoneNoon(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const map = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return new Date(Date.UTC(Number(map.year), Number(map.month) - 1, Number(map.day), 12, 0, 0));
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 86_400_000);
}
