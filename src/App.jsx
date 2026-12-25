import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './game/engine.js';
import { VEHICLES, getVehicleById } from './game/vehicles.js';
import { TRACKS, getTrackById } from './game/track.js';
import { loadSettings } from './game/storage.js';

function formatTime(ms) {
  if (ms == null || Number.isNaN(ms)) return '--:--.--';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const hun = Math.floor((ms % 1000) / 10);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(hun).padStart(2, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

const SEASON_OPTIONS = [
  { id: 'clear', label: 'CLEAR' },
  { id: 'rain', label: 'MONSOON' },
  { id: 'mist', label: 'MIST / DUSK' },
  { id: 'night', label: 'NIGHT HWY' },
];

const GRAPHICS_PRESETS = ['auto', 'low', 'medium', 'high', 'ultra'];

export default function App() {
  const mountRef = useRef(null);
  const engineRef = useRef(null);

  const [settings, setSettings] = useState(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Mobile Gyro Steering state
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const gyroBaseRef = useRef(null);
  const gyroSmoothRef = useRef(0);
  const [gyroNote, setGyroNote] = useState('');

  const [minimapPts, setMinimapPts] = useState([]);
  const [hud, setHud] = useState({
    phase: 'garage',
    countdownText: '',
    speedKmh: 0,
    gear: 1,
    rpmNorm: 0.16,
    nos: 1,
    sector: 'SHRI ANNAPURNA STRAIGHT',
    lap: 1,
    totalLaps: 3,
    position: 1,
    raceTimeMs: 0,
    currentLapMs: 0,
    bestLapMs: null,
    standings: [],
    carMapPos: { x: 0.2, y: 0.5 },
    carHeading: Math.PI,
    rivalMapDots: [],
    timeOfDay: 'dusk',
    cameraMode: 'CHASE',
    isDrifting: false,
    driftMeters: 0,
    driftCombo: 1,
    driftActiveScore: 0,
    driftTotalScore: 0,
    driftLost: false,
    isNosActive: false,
    nearMissActive: false,
    topSpeedKmh: 0,
    weather: settings.weather || 'clear',
    seasonPreset: 'mist',
    fps: 60,
    mapRecord: { bestLapMs: null, bestRaceMs: null, topSpeedKmh: 0, bestDriftScore: 0 },
    recordResult: null,
    muted: false,
    vehicleId: VEHICLES[0].id,
    paintColor: VEHICLES[0].defaultColor,
    trackId: TRACKS[0].id,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const engine = new GameEngine(el, (state) => {
      if (state.minimapPoints) setMinimapPts(state.minimapPoints);
      setHud((prev) => ({ ...prev, ...state }));
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Orientation-aware DeviceOrientation Gyro Tilt Steering
  useEffect(() => {
    if (!gyroEnabled) {
      engineRef.current?.setGyroSteer(0);
      gyroSmoothRef.current = 0;
      return undefined;
    }

    const onOrient = (e) => {
      const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
      let raw = 0;
      if (angle === 90) raw = -(e.beta ?? 0);
      else if (angle === -90 || angle === 270) raw = e.beta ?? 0;
      else raw = e.gamma ?? 0;

      if (gyroBaseRef.current === null) gyroBaseRef.current = raw;
      const delta = raw - gyroBaseRef.current;
      const deadzone = 3.0;
      const sens = settings.gyroSensitivity || 1.0;
      let steer = 0;
      if (Math.abs(delta) > deadzone) {
        steer = -(((delta - Math.sign(delta) * deadzone) / 22.0) * sens);
      }
      steer = Math.max(-1, Math.min(1, steer));
      gyroSmoothRef.current += (steer - gyroSmoothRef.current) * 0.28;
      engineRef.current?.setGyroSteer(gyroSmoothRef.current);
    };

    window.addEventListener('deviceorientation', onOrient, true);
    return () => {
      window.removeEventListener('deviceorientation', onOrient, true);
      engineRef.current?.setGyroSteer(0);
    };
  }, [gyroEnabled, settings.gyroSensitivity]);

  const applySetting = (partial) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(partial);
      return next;
    });
  };

  const handleToggleGyro = async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      setGyroNote('');
      return;
    }
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          setGyroNote('Gyro denied');
          return;
        }
      }
      gyroBaseRef.current = null;
      setGyroEnabled(true);
      setGyroNote('');
    } catch {
      setGyroNote('No gyro sensor');
    }
  };

  const handleRecenterGyro = () => {
    gyroBaseRef.current = null;
    gyroSmoothRef.current = 0;
  };

  const currentVehicle = useMemo(() => getVehicleById(hud.vehicleId), [hud.vehicleId]);
  const currentTrack = useMemo(() => getTrackById(hud.trackId), [hud.trackId]);

  const minimapPath = useMemo(() => {
    if (!minimapPts.length) return '';
    return (
      minimapPts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(2)} ${(p.y * 100).toFixed(2)}`)
        .join(' ') + ' Z'
    );
  }, [minimapPts]);

  const rpmSegments = 16;
  const activeRpm = Math.round(hud.rpmNorm * rpmSegments);
  const nosPct = Math.round(hud.nos * 100);
  const arrowAngleDeg = (-(hud.carHeading * 180) / Math.PI) + 180;
  const isRacingView = hud.phase === 'racing' || hud.phase === 'countdown';
  const speedStreakAlpha =
    hud.phase === 'racing'
      ? Math.min(1, Math.max(0, (hud.speedKmh - 145) / 145) * 0.65 + (hud.isNosActive ? 0.65 : 0))
      : 0;

  const bindTouch = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      engineRef.current?.setTouchInput(key, true);
    },
    onPointerUp: (e) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(key, false);
    },
    onPointerCancel: () => engineRef.current?.setTouchInput(key, false),
    onPointerLeave: () => engineRef.current?.setTouchInput(key, false),
    onContextMenu: (e) => e.preventDefault(),
  });

  const handleToggleDay = () => {
    const next = engineRef.current?.toggleTimeOfDay();
    if (next) setHud((p) => ({ ...p, timeOfDay: next }));
  };
  const handleToggleCam = () => {
    const next = engineRef.current?.toggleCameraMode();
    if (next) setHud((p) => ({ ...p, cameraMode: next }));
  };
  const handleToggleMute = () => {
    const next = engineRef.current?.toggleMute();
    if (typeof next === 'boolean') setHud((p) => ({ ...p, muted: next }));
  };
  const handleSelectVehicle = (id) => {
    const res = engineRef.current?.selectVehicle(id);
    if (res) setHud((p) => ({ ...p, vehicleId: res.vehicle.id, paintColor: res.paintColor }));
  };
  const handleCycleVehicle = (dir) => {
    const res = engineRef.current?.cycleVehicle(dir);
    if (res) setHud((p) => ({ ...p, vehicleId: res.vehicle.id, paintColor: res.paintColor }));
  };
  const handleSelectPaint = (hex) => {
    engineRef.current?.setPaintColor(hex);
    setHud((p) => ({ ...p, paintColor: hex }));
  };
  const handleSelectTrack = (id) => {
    engineRef.current?.selectTrack(id);
  };
  const handleStartRace = () => {
    setSettingsOpen(false);
    engineRef.current?.startRace();
  };
  const handleOpenGarage = () => {
    setSettingsOpen(false);
    engineRef.current?.openGarage();
  };
  const handleSelectSeason = (preset) => {
    engineRef.current?.setSeasonPreset(preset);
    setHud((p) => ({ ...p, seasonPreset: preset }));
  };
  const handlePauseToggle = () => engineRef.current?.togglePause();
  const handleResume = () => {
    setSettingsOpen(false);
    engineRef.current?.resume();
  };

  const driftHandleStat = Math.round((currentVehicle.stats.drift + currentVehicle.stats.handling) * 0.5);

  return (
    <div className={`game-shell ${hud.isNosActive ? 'nos-active' : ''}`}>
      <div ref={mountRef} className="canvas-mount" />

      <div
        className={`speed-lines-overlay ${hud.isNosActive ? 'nos' : ''}`}
        style={{ opacity: speedStreakAlpha.toFixed(3) }}
        aria-hidden="true"
      />
      <div className="vignette-overlay" aria-hidden="true" />

      <div className="hud-layer">
        {/* TOP BAR */}
        <div className="hud-top">
          <div className="hud-top-left">
            {isRacingView && (
              <div className="minimap-card">
                <svg viewBox="0 0 100 100" className="minimap-svg" aria-label="Track minimap">
                  {minimapPath && (
                    <>
                      <path d={minimapPath} fill="none" stroke="rgba(15,23,42,0.85)" strokeWidth="6" strokeLinejoin="round" />
                      <path d={minimapPath} fill="none" stroke="rgba(148,163,184,0.82)" strokeWidth="2.4" strokeLinejoin="round" />
                    </>
                  )}
                  {minimapPts.length > 0 && (
                    <circle cx={minimapPts[0].x * 100} cy={minimapPts[0].y * 100} r="2.6" fill="#00e5ff" />
                  )}
                  {(hud.rivalMapDots || []).map((dot, idx) => (
                    <circle key={idx} cx={dot.pos.x * 100} cy={dot.pos.y * 100} r="2.9" fill={dot.color} stroke="#0b1020" strokeWidth="1" />
                  ))}
                  <g transform={`translate(${hud.carMapPos.x * 100}, ${hud.carMapPos.y * 100}) rotate(${arrowAngleDeg})`}>
                    <polygon points="0,-5.8 4.4,4.2 0,2.2 -4.4,4.2" fill="#ff3b5c" stroke="#ffffff" strokeWidth="1" />
                  </g>
                </svg>
              </div>
            )}
            <div className="sector-block">
              <span className="brand-tag">NFS: KUCHINDA</span>
              <span className="sector-name">
                {hud.phase === 'garage'
                  ? currentTrack.shortName
                  : hud.phase === 'finished'
                    ? 'RACE COMPLETE'
                    : hud.phase === 'paused'
                      ? 'PAUSED'
                      : hud.sector}
              </span>
            </div>
            {settings.showFps && <div className="fps-pill">{hud.fps} FPS</div>}
          </div>

          {isRacingView && (
            <div className="timer-pill">
              <div className="timer-stat pos">
                <span className="lbl">POS</span>
                <span className="val">{ordinal(hud.position)}<small>/4</small></span>
              </div>
              <div className="timer-divider" />
              <div className="timer-stat">
                <span className="lbl">LAP</span>
                <span className="val">{hud.lap}<small>/{hud.totalLaps}</small></span>
              </div>
              <div className="timer-divider" />
              <div className="timer-stat">
                <span className="lbl">TIME</span>
                <span className="val mono">{formatTime(hud.raceTimeMs)}</span>
              </div>
            </div>
          )}

          <div className="hud-actions">
            {isRacingView && (
              <>
                <button
                  type="button"
                  className={`hud-btn gyro-btn ${gyroEnabled ? 'active' : ''}`}
                  onClick={handleToggleGyro}
                  title="Toggle Mobile Gyro Tilt Steering"
                >
                  {gyroEnabled ? 'GYRO ON' : 'GYRO'}
                </button>
                {gyroEnabled && (
                  <button type="button" className="hud-btn" onClick={handleRecenterGyro} title="Recenter Gyro">
                    CAL
                  </button>
                )}
              </>
            )}
            <button type="button" className="hud-btn" onClick={handleToggleDay} title="Toggle Dusk / Day / Night (T)">
              {hud.timeOfDay === 'day' ? 'DAY' : hud.timeOfDay === 'night' ? 'NIGHT' : 'DUSK'}
            </button>
            {isRacingView && (
              <button type="button" className="hud-btn" onClick={handleToggleCam} title="Switch Camera (C)">
                {hud.cameraMode}
              </button>
            )}
            <button type="button" className={`hud-btn ${hud.muted ? 'muted' : ''}`} onClick={handleToggleMute} title="Mute Audio (M)">
              {hud.muted ? 'MUTE' : 'SFX'}
            </button>
            {hud.phase === 'garage' && (
              <button type="button" className="hud-btn" onClick={() => setSettingsOpen(true)} title="Settings">
                ⚙
              </button>
            )}
            {isRacingView && (
              <button type="button" className="hud-btn pause-btn" onClick={handlePauseToggle} title="Pause (Esc / P)">
                ❚❚
              </button>
            )}
          </div>
        </div>

        {gyroNote && <div className="gyro-toast">{gyroNote}</div>}

        {/* PROMINENT FLOATING TITLE ON LIVE B-ROLL START SCREEN */}
        {hud.phase === 'garage' && (
          <div className="hero-title-banner" aria-hidden="false">
            <div className="hero-kicker">ODISHA STREET RACING · 10–12 KM CIRCUITS</div>
            <h1 className="hero-main-title">NFS: <span>KUCHINDA</span></h1>
          </div>
        )}

        {/* GARAGE & MAP + SEASON SELECTOR */}
        {hud.phase === 'garage' && (
          <div className="garage-overlay">
            <div className="garage-mid">
              <div className="garage-info-card">
                <div className="garage-meta">
                  <span className="garage-class">
                    {currentVehicle.isEv ? 'ELECTRIC · ' : ''}{currentVehicle.class.replace('_', ' ').toUpperCase()}
                  </span>
                  {currentVehicle.id === 'tata-safari' && <span className="sleeper-badge">GT-R SPEC</span>}
                </div>

                <div className="car-nav-row">
                  <button type="button" className="nav-arrow" onClick={() => handleCycleVehicle(-1)} aria-label="Previous car">‹</button>
                  <div className="car-title-wrap">
                    <h1 className="garage-car-name">{currentVehicle.name}</h1>
                    <p className="garage-tagline">{currentVehicle.tagline}</p>
                  </div>
                  <button type="button" className="nav-arrow" onClick={() => handleCycleVehicle(1)} aria-label="Next car">›</button>
                </div>

                <div className="swatch-row" role="radiogroup" aria-label="Paint colors">
                  {currentVehicle.colors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`swatch ${hud.paintColor === hex ? 'active' : ''}`}
                      style={{ background: hex }}
                      onClick={() => handleSelectPaint(hex)}
                      aria-label={`Paint ${hex}`}
                    />
                  ))}
                </div>

                <div className="stat-grid">
                  {[
                    ['TOP SPEED', currentVehicle.stats.topSpeed, '#00e5ff'],
                    ['ACCEL', currentVehicle.stats.accel, '#4ade80'],
                    ['HANDLING', driftHandleStat, '#ff8c1a'],
                    ['NOS', currentVehicle.stats.nos || 90, '#38bdf8'],
                  ].map(([label, val, col]) => (
                    <div className="stat-row" key={label}>
                      <span className="stat-lbl">{label}</span>
                      <div className="stat-track">
                        <div className="stat-fill" style={{ width: `${val}%`, background: col }} />
                      </div>
                      <span className="stat-num">{val}</span>
                    </div>
                  ))}
                </div>

                {/* Season / Weather & Time Selector */}
                <div className="weather-label">SEASON / WEATHER & TIME</div>
                <div className="weather-row season-4" role="radiogroup" aria-label="Season and weather condition">
                  {SEASON_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      className={`weather-chip ${hud.seasonPreset === w.id ? 'active' : ''}`}
                      onClick={() => handleSelectSeason(w.id)}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>

                <button type="button" className="drive-btn" onClick={handleStartRace}>
                  RACE · 3 LAPS ▸
                </button>
              </div>

              <div className="map-picker-card">
                <div className="map-picker-title">SELECT CIRCUIT ({TRACKS.length} MAPS)</div>
                <div className="map-list">
                  {TRACKS.map((tr) => {
                    const active = tr.id === hud.trackId;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        className={`map-chip ${active ? 'active' : ''}`}
                        style={{ '--map-accent': tr.accent }}
                        onClick={() => handleSelectTrack(tr.id)}
                      >
                        <div className="map-chip-top">
                          <span className="map-chip-name">{tr.shortName}</span>
                          <span className="map-chip-len">{tr.lengthLabel}</span>
                        </div>
                        <span className="map-chip-sub">{tr.envTag} · {tr.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="record-bar">
                  <span>LAP: <strong>{formatTime(hud.mapRecord?.bestLapMs)}</strong></span>
                  <span>RACE: <strong>{formatTime(hud.mapRecord?.bestRaceMs)}</strong></span>
                  <span>TOP: <strong>{hud.mapRecord?.topSpeedKmh || 0}</strong></span>
                </div>
              </div>
            </div>

            <div className="roster-strip" role="listbox" aria-label="12-car roster">
              {VEHICLES.map((v) => {
                const selected = v.id === currentVehicle.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`roster-chip ${selected ? 'active' : ''}`}
                    onClick={() => handleSelectVehicle(v.id)}
                  >
                    <span className="chip-dot" style={{ background: v.defaultColor }} />
                    <span className="chip-info">
                      <span className="chip-name">{v.shortName}</span>
                      <span className="chip-sub">{v.brand}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* COUNTDOWN 3... 2... 1... GO! */}
        {hud.phase === 'countdown' && hud.countdownText && (
          <div className={`countdown-overlay ${hud.countdownText === 'GO!' ? 'go' : ''}`}>
            <span>{hud.countdownText}</span>
          </div>
        )}

        {/* PAUSE MENU */}
        {hud.phase === 'paused' && !settingsOpen && (
          <div className="finish-overlay">
            <div className="finish-card pause-card">
              <div className="finish-kicker">{currentTrack.shortName} · LAP {hud.lap}/3</div>
              <div className="finish-rank pause-title">PAUSED</div>
              <div className="pause-menu-stack">
                <button type="button" className="drive-btn" onClick={handleResume}>RESUME</button>
                <button type="button" className="garage-back-btn" onClick={handleStartRace}>RESTART</button>
                <button type="button" className="garage-back-btn" onClick={() => setSettingsOpen(true)}>SETTINGS</button>
                <button type="button" className="garage-back-btn" onClick={handleOpenGarage}>GARAGE</button>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS MODAL */}
        {settingsOpen && (
          <div className="finish-overlay">
            <div className="finish-card settings-card">
              <div className="finish-kicker">SYSTEM PREFERENCES</div>
              <div className="settings-title">SETTINGS</div>

              <div className="setting-group">
                <span className="setting-lbl">GRAPHICS PRESET</span>
                <div className="preset-row">
                  {GRAPHICS_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`preset-btn ${settings.graphicsPreset === p ? 'active' : ''}`}
                      onClick={() => applySetting({ graphicsPreset: p })}
                    >
                      {p.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-slider">
                <span>MASTER VOL</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.masterVol}
                  onChange={(e) => applySetting({ masterVol: Number(e.target.value) })}
                />
                <span>{Math.round(settings.masterVol * 100)}%</span>
              </div>
              <div className="setting-slider">
                <span>ENGINE VOL</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.engineVol}
                  onChange={(e) => applySetting({ engineVol: Number(e.target.value) })}
                />
                <span>{Math.round(settings.engineVol * 100)}%</span>
              </div>
              <div className="setting-slider">
                <span>SFX VOL</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVol}
                  onChange={(e) => applySetting({ sfxVol: Number(e.target.value) })}
                />
                <span>{Math.round(settings.sfxVol * 100)}%</span>
              </div>
              <div className="setting-slider">
                <span>GYRO SENS</span>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={settings.gyroSensitivity}
                  onChange={(e) => applySetting({ gyroSensitivity: Number(e.target.value) })}
                />
                <span>{settings.gyroSensitivity.toFixed(1)}×</span>
              </div>

              <div className="toggle-row">
                <button
                  type="button"
                  className={`hud-btn ${settings.haptics ? 'active-toggle' : ''}`}
                  onClick={() => applySetting({ haptics: !settings.haptics })}
                >
                  HAPTICS: {settings.haptics ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className={`hud-btn ${settings.showFps ? 'active-toggle' : ''}`}
                  onClick={() => applySetting({ showFps: !settings.showFps })}
                >
                  FPS: {settings.showFps ? 'ON' : 'OFF'}
                </button>
              </div>

              <button type="button" className="drive-btn" onClick={() => setSettingsOpen(false)}>
                DONE
              </button>
            </div>
          </div>
        )}

        {/* FINISH RESULTS SCREEN */}
        {hud.phase === 'finished' && (
          <div className="finish-overlay">
            <div className="finish-card">
              <div className="finish-kicker">3-LAP RACE COMPLETE · {currentTrack.shortName}</div>
              {hud.recordResult?.anyNew && (
                <div className="new-record-badge">★ NEW RECORD!</div>
              )}
              <div className="finish-rank">{ordinal(hud.position)} PLACE</div>
              <div className="finish-time">
                TIME: {formatTime(hud.raceTimeMs)}
                {hud.recordResult?.flags?.newBestRace && <span className="rec-tag">NEW</span>}
              </div>
              <div className="finish-best">
                BEST LAP: {formatTime(hud.bestLapMs)}
                {hud.recordResult?.flags?.newBestLap && <span className="rec-tag">NEW</span>}
              </div>
              <div className="finish-spd">
                TOP SPEED: {hud.topSpeedKmh} KM/H · DRIFT: {hud.driftTotalScore} PTS
                {hud.recordResult?.flags?.newTopSpeed && <span className="rec-tag">NEW</span>}
              </div>

              <div className="standings-list">
                {(hud.standings || []).map((row, idx) => (
                  <div className={`standing-row ${row.isPlayer ? 'me' : ''}`} key={`${row.name}-${idx}`}>
                    <span className="st-pos">{ordinal(idx + 1)}</span>
                    <span className="st-name">{row.name}{row.isPlayer ? ' (YOU)' : ''}</span>
                    <span className="st-lap">LAP {row.lap}/3</span>
                  </div>
                ))}
              </div>

              <div className="finish-actions">
                <button type="button" className="drive-btn" onClick={handleStartRace}>
                  RACE AGAIN
                </button>
                <button type="button" className="garage-back-btn" onClick={handleOpenGarage}>
                  GARAGE
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ACTIVE RACING HUD */}
        {isRacingView && (
          <>
            <div className="status-center">
              {hud.nearMissActive && <span className="status-badge nearmiss">NEAR MISS +NOS!</span>}
              {hud.driftLost && <span className="status-badge lost">COMBO LOST</span>}
              {(hud.isDrifting || hud.driftActiveScore > 0) && (
                <span className="status-badge drift">
                  DRIFT x{hud.driftCombo} · {hud.driftActiveScore}
                </span>
              )}
              {hud.isNosActive && <span className="status-badge nos">NOS BOOST</span>}
            </div>

            <div className="hud-bottom">
              <div className="key-hints">
                <span><kbd>WASD</kbd> Drive</span>
                <span><kbd>SPACE</kbd> Drift</span>
                <span><kbd>SHIFT</kbd> NOS</span>
                <span><kbd>P</kbd> Pause</span>
                <span><kbd>C</kbd> Cam</span>
              </div>

              <div className="speed-cluster">
                <div className="speed-row">
                  <div className="gear-box">
                    <span className="gear-lbl">GEAR</span>
                    <span className="gear-val">{hud.gear}</span>
                  </div>
                  <div className="speed-readout">
                    <span className="speed-num">{hud.speedKmh}</span>
                    <span className="speed-unit">KM/H</span>
                  </div>
                </div>

                <div className="rpm-bar" aria-label="RPM gauge">
                  {Array.from({ length: rpmSegments }).map((_, i) => {
                    const on = i < activeRpm;
                    const zone = i >= 13 ? 'red' : i >= 10 ? 'amber' : 'cyan';
                    return <span key={i} className={`rpm-seg ${on ? `on ${zone}` : ''}`} />;
                  })}
                </div>

                <div className="nos-row">
                  <span className="nos-lbl">NOS</span>
                  <div className="nos-track">
                    <div className={`nos-fill ${hud.isNosActive ? 'firing' : ''}`} style={{ width: `${nosPct}%` }} />
                  </div>
                  <span className="nos-pct">{nosPct}%</span>
                </div>
              </div>
            </div>

            <div className="touch-controls">
              <div className="touch-left">
                <button type="button" className="touch-btn steer" aria-label="Steer Left" {...bindTouch('left')}>
                  ◀
                </button>
                <button type="button" className="touch-btn steer" aria-label="Steer Right" {...bindTouch('right')}>
                  ▶
                </button>
              </div>
              <div className="touch-right">
                <button type="button" className="touch-btn nos-btn" aria-label="NOS Boost" {...bindTouch('nos')}>
                  ⚡
                </button>
                <button type="button" className="touch-btn brake-btn" aria-label="Brake or Drift" {...bindTouch('brake')}>
                  BRK
                </button>
                <button type="button" className="touch-btn gas-btn" aria-label="Accelerate" {...bindTouch('throttle')}>
                  GAS
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
