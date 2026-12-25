import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from './game/engine.js';
import { VEHICLES, getVehicleById } from './game/vehicles.js';

function formatTime(ms) {
  if (ms == null || Number.isNaN(ms)) return '--:--.--';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const hun = Math.floor((ms % 1000) / 10);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(hun).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const [minimapPts, setMinimapPts] = useState([]);
  const [hud, setHud] = useState({
    speedKmh: 0,
    gear: 1,
    rpmNorm: 0.16,
    nos: 1,
    sector: 'SHRI ANNAPURNA STRAIGHT',
    lap: 1,
    currentLapMs: 0,
    bestLapMs: null,
    carMapPos: { x: 0.2, y: 0.5 },
    carHeading: Math.PI,
    timeOfDay: 'dusk',
    cameraMode: 'CHASE',
    isDrifting: false,
    driftMeters: 0,
    isNosActive: false,
    muted: false,
    vehicleId: VEHICLES[0].id,
    paintColor: VEHICLES[0].defaultColor,
    garageOpen: true,
  });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const engine = new GameEngine(el, (state) => {
      if (state.minimapPoints) {
        setMinimapPts(state.minimapPoints);
      }
      setHud((prev) => ({
        ...prev,
        ...state,
      }));
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const currentVehicle = useMemo(() => getVehicleById(hud.vehicleId), [hud.vehicleId]);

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

  const handleReset = () => engineRef.current?.resetCar();

  const handleSelectVehicle = (id) => {
    const res = engineRef.current?.selectVehicle(id);
    if (res) {
      setHud((p) => ({ ...p, vehicleId: res.vehicle.id, paintColor: res.paintColor }));
    }
  };

  const handleCycleVehicle = (dir) => {
    const res = engineRef.current?.cycleVehicle(dir);
    if (res) {
      setHud((p) => ({ ...p, vehicleId: res.vehicle.id, paintColor: res.paintColor }));
    }
  };

  const handleSelectPaint = (hex) => {
    engineRef.current?.setPaintColor(hex);
    setHud((p) => ({ ...p, paintColor: hex }));
  };

  const handleToggleGarage = (open) => {
    const next = typeof open === 'boolean' ? open : !hud.garageOpen;
    engineRef.current?.setGarageOpen(next);
    setHud((p) => ({ ...p, garageOpen: next }));
  };

  const speedStreakAlpha = hud.garageOpen
    ? 0
    : Math.min(1, Math.max(0, (hud.speedKmh - 145) / 145) * 0.65 + (hud.isNosActive ? 0.65 : 0));

  return (
    <div className={`game-shell ${hud.isNosActive ? 'nos-active' : ''}`}>
      <div ref={mountRef} className="canvas-mount" />

      {/* Asphalt 8-style radial speed lines (zero GPU cost!) */}
      <div
        className={`speed-lines-overlay ${hud.isNosActive ? 'nos' : ''}`}
        style={{ opacity: speedStreakAlpha.toFixed(3) }}
        aria-hidden="true"
      />

      <div className="vignette-overlay" aria-hidden="true" />

      {/* HUD Layer */}
      <div className="hud-layer">
        {/* TOP BAR */}
        <div className="hud-top">
          <div className="hud-top-left">
            {!hud.garageOpen && (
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
                  <g transform={`translate(${hud.carMapPos.x * 100}, ${hud.carMapPos.y * 100}) rotate(${arrowAngleDeg})`}>
                    <polygon points="0,-5.5 4.2,4.2 0,2.2 -4.2,4.2" fill="#ff3b5c" stroke="#ffffff" strokeWidth="1" />
                  </g>
                </svg>
              </div>
            )}
            <div className="sector-block">
              <span className="brand-tag">NFS: KUCHINDA</span>
              <span className="sector-name">
                {hud.garageOpen ? 'SELECT YOUR RIDE' : hud.sector}
              </span>
            </div>
          </div>

          {!hud.garageOpen && (
            <div className="timer-pill">
              <div className="timer-stat">
                <span className="lbl">LAP</span>
                <span className="val">{hud.lap}</span>
              </div>
              <div className="timer-divider" />
              <div className="timer-stat">
                <span className="lbl">TIME</span>
                <span className="val mono">{formatTime(hud.currentLapMs)}</span>
              </div>
              {hud.bestLapMs != null && (
                <>
                  <div className="timer-divider" />
                  <div className="timer-stat best">
                    <span className="lbl">BEST</span>
                    <span className="val mono">{formatTime(hud.bestLapMs)}</span>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="hud-actions">
            {!hud.garageOpen && (
              <div className="car-cycle-pill">
                <button type="button" className="hud-btn icon-btn" onClick={() => handleCycleVehicle(-1)} title="Previous Car ([)">
                  ‹
                </button>
                <button type="button" className="hud-btn car-btn" onClick={() => handleToggleGarage(true)} title="Open Garage">
                  {currentVehicle.shortName}
                </button>
                <button type="button" className="hud-btn icon-btn" onClick={() => handleCycleVehicle(1)} title="Next Car (])">
                  ›
                </button>
              </div>
            )}
            <button type="button" className="hud-btn" onClick={handleToggleDay} title="Toggle Dusk / Day (T)">
              {hud.timeOfDay === 'dusk' ? 'DUSK' : 'DAY'}
            </button>
            {!hud.garageOpen && (
              <button type="button" className="hud-btn" onClick={handleToggleCam} title="Switch Camera (C)">
                {hud.cameraMode}
              </button>
            )}
            <button type="button" className={`hud-btn ${hud.muted ? 'muted' : ''}`} onClick={handleToggleMute} title="Mute Audio (M)">
              {hud.muted ? 'MUTE' : 'SFX'}
            </button>
            {!hud.garageOpen && (
              <button type="button" className="hud-btn icon-btn" onClick={handleReset} title="Reset to Start (R)">
                ↺
              </button>
            )}
          </div>
        </div>

        {/* GARAGE / START SCREEN CAR SELECTOR */}
        {hud.garageOpen ? (
          <div className="garage-overlay">
            <div className="garage-info-card">
              <div className="garage-meta">
                <span className="garage-class">{currentVehicle.class.replace('_', ' ').toUpperCase()}</span>
                {currentVehicle.id === 'tata-safari' && <span className="sleeper-badge">GT-R RIVAL</span>}
              </div>
              <h1 className="garage-car-name">{currentVehicle.name}</h1>
              <p className="garage-tagline">{currentVehicle.tagline}</p>

              {/* Color Swatches */}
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

              {/* Performance Stat Bars */}
              <div className="stat-grid">
                {[
                  ['SPEED', currentVehicle.stats.topSpeed, '#00e5ff'],
                  ['ACCEL', currentVehicle.stats.accel, '#4ade80'],
                  ['DRIFT', currentVehicle.stats.drift, '#ff8c1a'],
                  ['GRIP', currentVehicle.stats.handling, '#a78bfa'],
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

              <button type="button" className="drive-btn" onClick={() => handleToggleGarage(false)}>
                RACE NOW ▸
              </button>
            </div>

            {/* Horizontal 12-Car Selector Strip */}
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
        ) : (
          <>
            {/* Dynamic Status Badges */}
            <div className="status-center">
              {hud.isDrifting && (
                <span className="status-badge drift">
                  DRIFT{hud.driftMeters > 3 ? ` · ${hud.driftMeters}M` : ''}
                </span>
              )}
              {hud.isNosActive && <span className="status-badge nos">NOS BOOST</span>}
            </div>

            {/* BOTTOM BAR */}
            <div className="hud-bottom">
              <div className="key-hints">
                <span><kbd>WASD</kbd> Drive</span>
                <span><kbd>SPACE</kbd> Drift</span>
                <span><kbd>SHIFT</kbd> NOS</span>
                <span><kbd>[</kbd><kbd>]</kbd> Swap Car</span>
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

            {/* Responsive Mobile Touch Controls */}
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
