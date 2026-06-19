const METHOD_OPTIONS = [
  { value: 2, label: "ISNA" },
  { value: 3, label: "MWL" },
  { value: 4, label: "Umm Al-Qura" },
  { value: 5, label: "Egyptian" },
  { value: 12, label: "UOIF" },
  { value: 21, label: "Moroccan Ministry" },
];

export class SettingsDrawer {
  constructor(root, toggleButton, onApply) {
    this.root = root;
    this.toggleButton = toggleButton;
    this.onApply = onApply;
    this.isOpen = false;

    this.toggleButton.addEventListener("click", () => {
      this.isOpen ? this.close() : this.open();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.isOpen) {
        this.close();
      }
    });
  }

  render(state) {
    const { settings, location } = state;

    this.root.innerHTML = `
      <div class="settings-copy">
        <p class="eyebrow">Controls</p>
        <h2 class="settings-title">Clock Settings</h2>
        <p class="settings-hint">Minimal by default. Numbers and alternate labels stay optional.</p>
      </div>

      <form class="settings-form" id="settings-form">
        <div class="settings-group">
          <label>Location</label>
          <div class="location-summary">
            <div>
              <strong>${escapeHtml(location.city || "Unknown")}</strong>
              <p class="location-copy">${escapeHtml(location.country || "")} ${escapeHtml(location.timezone || "UTC")}</p>
            </div>
            <button class="ghost-button" type="button" id="use-browser-location">Change</button>
          </div>
        </div>

        <div class="settings-group">
          <label for="method">Calculation method</label>
          <select id="method" name="method">
            ${METHOD_OPTIONS.map((option) => `<option value="${option.value}" ${Number(settings.method) === option.value ? "selected" : ""}>${option.label}</option>`).join("")}
          </select>
        </div>

        <fieldset class="settings-group">
          <legend>Dial labels</legend>
          <select id="labelLang" name="labelLang">
            <option value="ar" ${settings.labelLang === "ar" ? "selected" : ""}>Arabic only</option>
            <option value="en" ${settings.labelLang === "en" ? "selected" : ""}>Latin only</option>
            <option value="both" ${settings.labelLang === "both" ? "selected" : ""}>Both stacked</option>
          </select>
          <label class="checkbox-row"><span>Show prayer times</span><input type="checkbox" name="showPrayerTimes" ${settings.showPrayerTimes ? "checked" : ""} /></label>
          <label class="checkbox-row"><span>Show digital clock</span><input type="checkbox" name="showDigitalClock" ${settings.showDigitalClock ? "checked" : ""} /></label>
          <label class="checkbox-row"><span>Show info overlay</span><input type="checkbox" name="showInfoOverlay" ${settings.showInfoOverlay ? "checked" : ""} /></label>
        </fieldset>

        <fieldset class="settings-group">
          <legend>Overlays</legend>
          <label class="checkbox-row"><span>Show Duha arc</span><input type="checkbox" name="duha" ${settings.overlays.duha ? "checked" : ""} /></label>
          <label class="checkbox-row"><span>Show Qiyam arc</span><input type="checkbox" name="qiyam" ${settings.overlays.qiyam ? "checked" : ""} /></label>
        </fieldset>

        <div class="settings-group">
          <label for="dialSpacing">Dial spacing</label>
          <select id="dialSpacing" name="dialSpacing">
            <option value="uniform" ${settings.dialSpacing === "uniform" ? "selected" : ""}>Uniform</option>
            <option value="proportional" ${settings.dialSpacing === "proportional" ? "selected" : ""}>Proportional</option>
          </select>
        </div>

        <div class="settings-group">
          <label for="secondsMode">Seconds hand</label>
          <select id="secondsMode" name="secondsMode">
            <option value="smooth" ${settings.secondsMode === "smooth" ? "selected" : ""}>Smooth sweep</option>
            <option value="tick" ${settings.secondsMode === "tick" ? "selected" : ""}>Tick each second</option>
          </select>
        </div>

        <div class="settings-group">
          <label>Display</label>
          <button class="ghost-button" type="button" id="toggle-fullscreen" ${state.fullscreenSupported ? "" : "disabled"}>
            ${state.fullscreenSupported ? (state.isFullscreen ? "Exit fullscreen" : "Enter fullscreen") : "Fullscreen unavailable"}
          </button>
        </div>

        <fieldset class="settings-group">
          <legend>Manual location</legend>
          <div class="field-grid">
            <div class="field full">
              <label for="city">City label</label>
              <input id="city" name="city" type="text" value="${escapeHtml(location.city || "")}" />
            </div>
            <div class="field">
              <label for="country">Country code</label>
              <input id="country" name="country" type="text" maxlength="2" value="${escapeHtml(location.country || "")}" />
            </div>
            <div class="field">
              <label for="timezone">Timezone</label>
              <input id="timezone" name="timezone" type="text" value="${escapeHtml(location.timezone || "UTC")}" />
            </div>
            <div class="field">
              <label for="lat">Latitude</label>
              <input id="lat" name="lat" type="number" step="0.0001" value="${location.lat}" />
            </div>
            <div class="field">
              <label for="lng">Longitude</label>
              <input id="lng" name="lng" type="number" step="0.0001" value="${location.lng}" />
            </div>
          </div>
        </fieldset>

        <button class="primary-button" type="submit">Apply</button>
      </form>
    `;

    this.root.querySelector("#settings-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      this.onApply({
        method: Number(formData.get("method")),
        labelLang: String(formData.get("labelLang")),
        dialSpacing: String(formData.get("dialSpacing")),
        secondsMode: String(formData.get("secondsMode")),
        showPrayerTimes: formData.get("showPrayerTimes") === "on",
        showDigitalClock: formData.get("showDigitalClock") === "on",
        showInfoOverlay: formData.get("showInfoOverlay") === "on",
        overlays: {
          duha: formData.get("duha") === "on",
          qiyam: formData.get("qiyam") === "on",
        },
        location: {
          city: String(formData.get("city")).trim(),
          country: String(formData.get("country")).trim().toUpperCase(),
          timezone: String(formData.get("timezone")).trim() || "UTC",
          lat: Number(formData.get("lat")),
          lng: Number(formData.get("lng")),
        },
      });
      this.close();
    });

    this.root.querySelector("#use-browser-location").addEventListener("click", () => {
      this.onApply({ useBrowserLocation: true });
      this.close();
    });

    this.root.querySelector("#toggle-fullscreen").addEventListener("click", () => {
      if (state.fullscreenSupported) {
        this.onApply({ toggleFullscreen: true });
      }
    });
  }

  open() {
    this.isOpen = true;
    this.root.classList.add("open");
    this.root.setAttribute("aria-hidden", "false");
    this.toggleButton.setAttribute("aria-expanded", "true");
  }

  close() {
    this.isOpen = false;
    this.root.classList.remove("open");
    this.root.setAttribute("aria-hidden", "true");
    this.toggleButton.setAttribute("aria-expanded", "false");
  }
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
