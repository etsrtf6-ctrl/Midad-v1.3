export const CITY_STORAGE_KEY = 'midad_prayer_city_v1';

export interface SavedCityLocation {
  name: string;
  lat: number;
  lng: number;
}

export const DEFAULT_CITY_LOCATION: SavedCityLocation = {
  name: 'الدار البيضاء',
  lat: 33.5731,
  lng: -7.5898,
};

export function loadSavedCity(storageKey = CITY_STORAGE_KEY): SavedCityLocation | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng) &&
      parsed.lat >= -90 &&
      parsed.lat <= 90 &&
      parsed.lng >= -180 &&
      parsed.lng <= 180
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : 'موقعي الحالي',
      };
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
}

export function saveCity(city: SavedCityLocation, storageKey = CITY_STORAGE_KEY): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        name: city.name.trim() || 'موقعي الحالي',
        lat: city.lat,
        lng: city.lng,
      })
    );
  } catch {
    // Ignore storage restrictions
  }
}
