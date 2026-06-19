const STORAGE_KEY = "prayerclock.location";

export class LocationResolver {
  async resolve() {
    const cached = this.getCached();
    if (cached) {
      return cached;
    }

    try {
      const coords = await this.requestBrowserLocation();
      const resolved = {
        lat: coords.latitude,
        lng: coords.longitude,
        city: "Current location",
        country: "",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      };
      this.save(resolved);
      return resolved;
    } catch {
      return {
        lat: 21.4225,
        lng: 39.8262,
        city: "Mecca",
        country: "SA",
        timezone: "Asia/Riyadh",
      };
    }
  }

  getCached() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  save(location) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
    return location;
  }

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  }

  requestBrowserLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation unavailable"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve(coords),
        (error) => reject(error),
        {
          enableHighAccuracy: true,
          maximumAge: 300_000,
          timeout: 10_000,
        },
      );
    });
  }
}
