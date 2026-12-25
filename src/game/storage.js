const RECORDS_KEY = 'nfs-kuchinda:records:v1';
const SETTINGS_KEY = 'nfs-kuchinda:settings:v1';

export const DEFAULT_SETTINGS = {
  graphicsPreset: 'auto', // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
  masterVol: 0.85,
  engineVol: 0.85,
  sfxVol: 0.85,
  gyroSensitivity: 1.0,
  haptics: true,
  showFps: false,
  weather: 'clear', // 'clear' | 'mist' | 'rain'
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function loadAllRecords() {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function getMapRecord(trackId) {
  const all = loadAllRecords();
  return all[trackId] || { bestLapMs: null, bestRaceMs: null, topSpeedKmh: 0, bestDriftScore: 0 };
}

/**
 * Updates per-map localStorage records and returns which categories set a NEW RECORD.
 */
export function recordRaceResult(trackId, { bestLapMs, raceTimeMs, topSpeedKmh, driftScore }) {
  const all = loadAllRecords();
  const prev = all[trackId] || { bestLapMs: null, bestRaceMs: null, topSpeedKmh: 0, bestDriftScore: 0 };
  const flags = {
    newBestLap: false,
    newBestRace: false,
    newTopSpeed: false,
  };

  if (bestLapMs != null && (prev.bestLapMs == null || bestLapMs < prev.bestLapMs)) {
    prev.bestLapMs = Math.round(bestLapMs);
    flags.newBestLap = true;
  }
  if (raceTimeMs != null && raceTimeMs > 0 && (prev.bestRaceMs == null || raceTimeMs < prev.bestRaceMs)) {
    prev.bestRaceMs = Math.round(raceTimeMs);
    flags.newBestRace = true;
  }
  if (topSpeedKmh > (prev.topSpeedKmh || 0)) {
    prev.topSpeedKmh = Math.round(topSpeedKmh);
    flags.newTopSpeed = true;
  }
  if (driftScore > (prev.bestDriftScore || 0)) {
    prev.bestDriftScore = Math.round(driftScore);
  }

  all[trackId] = prev;
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage errors
  }

  return { record: prev, flags, anyNew: flags.newBestLap || flags.newBestRace || flags.newTopSpeed };
}
