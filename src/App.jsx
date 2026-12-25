import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './game/engine.js';
import { VEHICLES, getVehicleById } from './game/vehicles.js';
import { TRACKS, getTrackById } from './game/track.js';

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

export default function App() {
  const mountRef = useRef(null);
  const engineRef = useRef(null);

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
    isNosActive: false,
    nearMissActive: false,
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

  // DeviceOrientation Gyro Tilt Steering handler (orientation-aware + deadzone + smoothing + clamp)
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
      else raw = e.gamma ?? 0; // Portrait default

      if (gyroBaseRef.current === null) gyroBaseRef.current = raw;
      const delta = raw - gyroBaseRef.current;
      const deadzone = 3.0;
      let steer = 0;
      if (Math.abs(delta) > deadzone) {
        steer = -((delta - Math.sign(delta) * deadzone) / 22.0);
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
  }, [gyroEnabled]);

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
  const handleStartRace = () => engineRef.current?.startRace();
  const handleOpenGarage = () => engineRef.current?.openGarage();

  const driftHandleStat = Math.round((currentVehicle.stats.drift + currentVehicle.stats.handling) * 0.5);

  return (
    <div className={`game-shell ${hud.isNosActive ? 'nos-active' : ''}`}>
      <div ref={mountRef} className="canvas-mount" />

      {/* Asphalt 8-style radial speed lines */}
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
                    : hud.sector}
              </span>
            </div>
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
                <button type="button" className="hud-btn" onClick={handleOpenGarage} title="Garage / Maps">
                  GARAGE
                </button>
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
            <button type="button" className="hud-btn" onClick={handleToggleDay} title="Toggle Dusk / Day (T)">
              {hud.timeOfDay === 'dusk' ? 'DUSK' : 'DAY'}
            </button>
            {isRacingView && (
              <button type="button" className="hud-btn" onClick={handleToggleCam} title="Switch Camera (C)">
                {hud.cameraMode}
              </button>
            )}
            <button type="button" className={`hud-btn ${hud.muted ? 'muted' : ''}`} onClick={handleToggleMute} title="Mute Audio (M)">
              {hud.muted ? 'MUTE' : 'SFX'}
            </button>
          </div>
        </div>

        {gyroNote && <div className="gyro-toast">{gyroNote}</div>}

        {/* GARAGE & MAP SELECTOR */}
        {hud.phase === 'garage' && (
          <div className="garage-overlay">
            <div className="garage-mid">
              {/* Car Info & Stats */}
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
                    ['DRIFT / GRIP', driftHandleStat, '#ff8c1a'],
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

                <button type="button" className="drive-btn" onClick={handleStartRace}>
                  RACE · 3 LAPS ▸
                </button>
              </div>

              {/* 5-Track Map Picker */}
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
                        <span className="map-chip-sub">{tr.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 12-Car Strip */}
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

        {/* FINISH RESULTS SCREEN */}
        {hud.phase === 'finished' && (
          <div className="finish-overlay">
            <div className="finish-card">
              <div className="finish-kicker">3-LAP RACE COMPLETE · {currentTrack.shortName}</div>
              <div className="finish-rank">{ordinal(hud.position)} PLACE</div>
              <div className="finish-time">TIME: {formatTime(hud.raceTimeMs)}</div>
              {hud.bestLapMs != null && (
                <div className="finish-best">BEST LAP: {formatTime(hud.bestLapMs)}</div>
              )}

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
              {hud.isDrifting && (
                <span className="status-badge drift">
                  DRIFT{hud.driftMeters > 3 ? ` · ${hud.driftMeters}M` : ''}
                </span>
              )}
              {hud.isNosActive && <span className="status-badge nos">NOS BOOST</span>}
            </div>

            <div className="hud-bottom">
              <div className="key-hints">
                <span><kbd>WASD</kbd> Drive</span>
                <span><kbd>SPACE</kbd> Drift</span>
                <span><kbd>SHIFT</kbd> NOS</span>
                <span><kbd>C</kbd> Cam</span>
                <span><kbd>T</kbd> Dusk/Day</span>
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
