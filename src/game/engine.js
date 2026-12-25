import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const RadialBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.52) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;
    void main() {
      if (uStrength <= 0.0005) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - uCenter;
      float dist = length(dir);
      // Keep car & center focal zone razor sharp!
      float mask = smoothstep(0.24, 0.68, dist);
      float amt = uStrength * mask;
      vec4 col = vec4(0.0);
      for (int i = 0; i < 6; i++) {
        float scale = 1.0 - amt * (float(i) / 5.0);
        col += texture2D(tDiffuse, uCenter + dir * scale);
      }
      gl_FragColor = col / 6.0;
    }
  `,
};
import { TRACKS, buildTrack, getTrackById } from './track.js';
import { buildSportsCar } from './car.js';
import { VEHICLES, getVehicleById } from './vehicles.js';
import { CarPhysics } from './physics.js';
import { RacingAudio } from './audio.js';
import { createGlowSprite, createSmokeSprite } from './textures.js';
import { getMapRecord, loadSettings, recordRaceResult, saveSettings } from './storage.js';

const CAMERA_MODES = ['CHASE', 'FAR', 'HOOD'];
const TOTAL_LAPS = 3;

export class GameEngine {
  constructor(container, onHudUpdate) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.disposed = false;
    this.rafId = null;
    this.timeOfDay = 'dusk';
    this.cameraModeIndex = 0;

    // Game phase: 'garage' | 'countdown' | 'racing' | 'paused' | 'finished'
    this.phase = 'garage';
    this.paused = false;
    this.settings = loadSettings();
    this.weather = this.settings.weather || 'clear';
    this.countdownTimer = 0;
    this.lastCountdownNum = 4;
    this.finishStandings = [];
    this.recordResult = null;
    this.position = 1;
    this.nearMissTimer = 0;

    // Drift combo state
    this.driftCombo = 1;
    this.driftActiveScore = 0;
    this.driftTotalScore = 0;
    this.driftChainTimer = 0;
    this.driftLostTimer = 0;

    // FPS counter
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.fpsValue = 60;

    // Haptics & B-Roll cruising state
    this.lastNosState = false;
    this.brollT = 0;
    this.seasonPreset = this.settings.weather === 'rain' ? 'rain' : this.settings.weather === 'mist' ? 'mist' : 'clear';

    // Pre-allocated scratch objects (zero per-frame GC allocations!)
    this._vFwd = new THREE.Vector3();
    this._vRight = new THREE.Vector3();
    this._vPos = new THREE.Vector3();
    this._vLook = new THREE.Vector3();
    this._vUp = new THREE.Vector3(0, 1, 0);
    this._mBasis = new THREE.Matrix4();

    this.garageAngle = 0.62;
    this.currentVehicle = VEHICLES[0];
    this.currentPaint = this.currentVehicle.defaultColor;
    this.currentTrackId = TRACKS[0].id;

    this.isMobile =
      window.matchMedia?.('(hover: none) and (pointer: coarse)')?.matches ||
      Math.min(window.innerWidth, window.innerHeight) < 760;
    this.driftMeters = 0;

    this.input = {
      throttle: false,
      brake: false,
      left: false,
      right: false,
      handbrake: false,
      nos: false,
      gyroSteer: 0,
    };

    // ---------------- RENDERER (ACES + sRGB + Soft Shadows) ----------------
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.35 : 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // ---------------- SCENE, SKY DOME & ATMOSPHERIC FOG ----------------
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x0b1020, 0.0016);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x080c18);

    this.skyMat = this._createSkyDome();

    // ---------------- PROCEDURAL PMREM REFLECTION STUDIO ----------------
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.envRenderTarget = null;
    this._rebuildEnvMap('dusk');

    // ---------------- CAMERA ----------------
    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.25, 4200);
    this.camPos = new THREE.Vector3(0, 6, 20);
    this.camLook = new THREE.Vector3(0, 1, 0);
    this.camRoll = 0;
    this.shakeAmount = 0;

    // ---------------- POST PROCESSING (Conservative Bloom) ----------------
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloomScale = this.isMobile ? 0.5 : 1.0;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(container.clientWidth * bloomScale)),
        Math.max(1, Math.floor(container.clientHeight * bloomScale))
      ),
      0.34,
      0.42,
      0.92
    );
    this.composer.addPass(this.bloomPass);

    // Lightweight speed-sensitive radial motion blur (desktop only; keeps center car sharp!)
    this.blurPass = null;
    if (!this.isMobile) {
      this.blurPass = new ShaderPass(RadialBlurShader);
      this.composer.addPass(this.blurPass);
    }
    this.composer.addPass(new OutputPass());

    // Throttled CubeCamera dynamic reflection probe around player car (desktop only)
    this.cubeRT = null;
    this.cubeCam = null;
    this.cubeTimer = 0.0;
    if (!this.isMobile) {
      this.cubeRT = new THREE.WebGLCubeRenderTarget(128, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        type: THREE.HalfFloatType,
      });
      this.cubeCam = new THREE.CubeCamera(1.5, 3600, this.cubeRT);
      this.scene.add(this.cubeCam);
    }

    // ---------------- LIGHTING ----------------
    this.hemiLight = new THREE.HemisphereLight(0x49689a, 0x1a1c24, 0.9);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0x9fc2ff, 1.5);
    this.dirLight.position.set(80, 110, -40);
    this.dirLight.castShadow = true;
    const shadowSize = this.isMobile ? 1024 : 2048;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 280;
    const d = 52;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight, this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xff8c42, 0.45);
    this.rimLight.position.set(-140, 28, -180);
    this.scene.add(this.rimLight);

    // ---------------- TRACK, PLAYER, AI RIVALS, PHYSICS, AUDIO ----------------
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.track = buildTrack(this.currentTrackId, this.maxAniso);
    this.scene.add(this.track.group);
    this._applyTrackMood();

    this.car = buildSportsCar(this.currentVehicle, this.currentPaint);
    if (this.cubeRT) this.car.setEnvMap(this.cubeRT.texture);
    this.scene.add(this.car.root);

    this.physics = new CarPhysics(this.track);
    this.physics.setVehicleProfile(this.currentVehicle);

    this.audio = new RacingAudio();
    this.audio.setEvMode(!!this.currentVehicle.isEv);
    this.audio.setVolumes({
      master: this.settings.masterVol,
      engine: this.settings.engineVol,
      sfx: this.settings.sfxVol,
    });

    this.rivals = [];
    this._spawnRivals();

    // ---------------- PARTICLES, RAIN & PERSISTENT SKID MARKS ----------------
    this._initParticles();
    this._initRain();
    this._initSkidMarks();
    this.applyGraphicsPreset(this.settings.graphicsPreset);
    this.setWeather(this.weather);

    this._snapCamera();

    // ---------------- EVENTS ----------------
    this._onResize = this.handleResize.bind(this);
    this._onKeyDown = this.handleKeyDown.bind(this);
    this._onKeyUp = this.handleKeyUp.bind(this);
    this._onPointerUnlock = () => this.audio.unlock();

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('pointerdown', this._onPointerUnlock, { passive: true });

    this.hudTimer = 0;
    this._emitHud(true);

    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  _applyTrackMood() {
    const tr = this.track.trackDef;
    const isDay = this.timeOfDay === 'day';
    const isNight = this.timeOfDay === 'night';
    this.track.setTimeOfDay(isDay ? 'day' : 'dusk');

    if (isDay) {
      const fogHex = this.weather === 'rain' ? 0x748899 : this.weather === 'mist' ? 0xc0d2de : 0xbdd4e6;
      this.fog.color.setHex(fogHex);
      this.scene.background.setHex(fogHex);
      this.fog.density = tr.fogDensity * (this.weather === 'rain' ? 1.1 : this.weather === 'mist' ? 1.35 : 0.55);
      this.skyMat.uniforms.topColor.value.setHex(this.weather === 'rain' ? 0x3b5369 : 0x1e6fb8);
      this.skyMat.uniforms.midColor.value.setHex(this.weather === 'rain' ? 0x5f778c : 0x67a9df);
      this.skyMat.uniforms.horizonColor.value.setHex(this.weather === 'rain' ? 0x8fa1b0 : 0xdbeaf4);
      this.skyMat.uniforms.sunColor.value.setHex(this.weather === 'rain' ? 0xe5edf3 : 0xfff3cf);
      this.skyMat.uniforms.sunDir.value.set(-0.55, 0.42, -0.72).normalize();
      this.skyMat.uniforms.uNightAmount.value = 0.0;
    } else if (isNight) {
      const fogHex = this.weather === 'rain' ? 0x050912 : 0x070d1c;
      this.fog.color.setHex(fogHex);
      this.scene.background.setHex(fogHex);
      this.fog.density = tr.fogDensity * (this.weather === 'mist' ? 1.45 : this.weather === 'rain' ? 1.25 : 0.92);
      this.skyMat.uniforms.topColor.value.setHex(0x03060f);
      this.skyMat.uniforms.midColor.value.setHex(0x091329);
      this.skyMat.uniforms.horizonColor.value.setHex(0x162442);
      this.skyMat.uniforms.sunColor.value.setHex(0xd8e8ff); // Glowing cool moon disc!
      this.skyMat.uniforms.sunDir.value.set(-0.52, 0.34, -0.78).normalize();
      this.skyMat.uniforms.uNightAmount.value = 1.0;
    } else if (tr.mood === 'ghati') {
      const fogHex = this.weather === 'rain' ? 0x140e19 : 0x261626;
      this.fog.color.setHex(fogHex);
      this.scene.background.setHex(fogHex);
      this.fog.density = tr.fogDensity * (this.weather === 'mist' ? 1.4 : this.weather === 'rain' ? 1.25 : 0.95);
      this.skyMat.uniforms.topColor.value.setHex(0x110c26);
      this.skyMat.uniforms.midColor.value.setHex(this.weather === 'rain' ? 0x231630 : 0x3b1f42);
      this.skyMat.uniforms.horizonColor.value.setHex(this.weather === 'rain' ? 0x4c2832 : 0x9c4242);
      this.skyMat.uniforms.sunColor.value.setHex(0xffae52);
      this.skyMat.uniforms.sunDir.value.set(-0.58, 0.16, -0.79).normalize();
      this.skyMat.uniforms.uNightAmount.value = 0.0;
    } else if (tr.mood === 'forest') {
      const fogHex = 0x0d1e1b;
      this.fog.color.setHex(fogHex);
      this.scene.background.setHex(fogHex);
      this.fog.density = tr.fogDensity * (this.weather === 'mist' ? 1.35 : this.weather === 'rain' ? 1.2 : 0.9);
      this.skyMat.uniforms.topColor.value.setHex(0x07121c);
      this.skyMat.uniforms.midColor.value.setHex(0x132c33);
      this.skyMat.uniforms.horizonColor.value.setHex(0x2e4548);
      this.skyMat.uniforms.sunColor.value.setHex(0xffab62);
      this.skyMat.uniforms.sunDir.value.set(-0.58, 0.18, -0.79).normalize();
      this.skyMat.uniforms.uNightAmount.value = 0.0;
    } else {
      const fogHex = this.weather === 'rain' ? 0x0a1120 : 0x11182c;
      this.fog.color.setHex(fogHex);
      this.scene.background.setHex(fogHex);
      this.fog.density = tr.fogDensity * (this.weather === 'mist' ? 1.45 : this.weather === 'rain' ? 1.25 : 0.9);
      this.skyMat.uniforms.topColor.value.setHex(this.weather === 'rain' ? 0x070d1c : 0x0a1226);
      this.skyMat.uniforms.midColor.value.setHex(this.weather === 'rain' ? 0x121f38 : 0x1d2b4e);
      this.skyMat.uniforms.horizonColor.value.setHex(this.weather === 'rain' ? 0x2c2b42 : 0x6b3a4f);
      this.skyMat.uniforms.sunColor.value.setHex(0xff9b4a);
      this.skyMat.uniforms.sunDir.value.set(-0.58, 0.16, -0.79).normalize();
      this.skyMat.uniforms.uNightAmount.value = 0.0;
    }
    this.track.setWeather(this.weather);
  }

  _spawnRivals() {
    for (const r of this.rivals) {
      this.scene.remove(r.car.root);
    }
    this.rivals = [];

    const pool = VEHICLES.filter((v) => v.id !== this.currentVehicle.id);
    // Always include a spicy rival mix (guarantee Tata Safari or GT-R shows up if player isn't driving it!)
    const picked = [];
    const preferredIds = ['tata-safari', 'nissan-gtr', 'ferrari', 'porsche-gt3', 'bmw-m4', 'lamborghini'];
    for (const pid of preferredIds) {
      if (picked.length >= 3) break;
      const found = pool.find((v) => v.id === pid);
      if (found) picked.push(found);
    }
    for (const v of pool) {
      if (picked.length >= 3) break;
      if (!picked.includes(v)) picked.push(v);
    }

    // 2x2 grid spots (player starts rear-left at -14.5m, -3.4m)
    const gridSlots = [
      { distBack: 6.5, laneOffset: -3.4, baseSpeedRatio: 0.87, laneTarget: -2.4 },
      { distBack: 6.5, laneOffset: 3.4, baseSpeedRatio: 0.82, laneTarget: 2.6 },
      { distBack: 14.5, laneOffset: 3.4, baseSpeedRatio: 0.78, laneTarget: 0.2 },
    ];

    picked.forEach((veh, idx) => {
      const slot = gridSlots[idx];
      const paint = veh.colors[(idx + 1) % veh.colors.length];
      const carObj = buildSportsCar(veh, paint, { isRival: true });
      this.scene.add(carObj.root);

      const tStart = (1 - slot.distBack / this.track.totalLength) % 1;
      const sample = this.track.sampleAtT(tStart);
      const pos = sample.pos.clone().addScaledVector(sample.right, slot.laneOffset);
      carObj.root.position.copy(pos);
      carObj.root.rotation.y = Math.atan2(sample.tan.x, sample.tan.z);

      this.rivals.push({
        id: veh.id,
        name: veh.shortName,
        vehicle: veh,
        paint,
        car: carObj,
        t: tStart,
        lap: 1,
        passedHalfway: false,
        lastT: tStart,
        lateral: slot.laneOffset,
        laneTarget: slot.laneTarget,
        laneTimer: 2 + idx * 1.3,
        speedMs: 0,
        baseMaxMs: Math.min(72, veh.physics.maxSpeedMs * slot.baseSpeedRatio),
        nearMissCooldown: 0,
        worldPos: pos.clone(),
        heading: Math.atan2(sample.tan.x, sample.tan.z),
        finished: false,
        finishTimeMs: null,
      });
    });
  }

  _rebuildEnvMap(mode) {
    const isDay = mode === 'day';
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isDay ? 0x8bb6da : 0x0b1224);

    const topStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 2.2),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xffffff : 0xdbeeff, side: THREE.DoubleSide })
    );
    topStrip.position.set(0, 8, 2);
    topStrip.rotation.x = Math.PI / 2;
    envScene.add(topStrip);

    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 5),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xfff3d1 : 0xff7b2e, side: THREE.DoubleSide })
    );
    warmPanel.position.set(-10, 1.5, -10);
    warmPanel.lookAt(0, 0, 0);
    envScene.add(warmPanel);

    const cyanPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 2.4),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xc2e6ff : 0x00e5ff, side: THREE.DoubleSide })
    );
    cyanPanel.position.set(10, 2.5, -8);
    cyanPanel.lookAt(0, 0, 0);
    envScene.add(cyanPanel);

    const sidePanel = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 4),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xe6f2ff : 0x4f75b5, side: THREE.DoubleSide })
    );
    sidePanel.position.set(10, 1.5, 10);
    sidePanel.lookAt(0, 0, 0);
    envScene.add(sidePanel);

    const nextRT = this.pmrem.fromScene(envScene, 0.035);
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = nextRT;
    this.scene.environment = nextRT.texture;
  }

  _createSkyDome() {
    // NaN-safe camera-locked sky dome with glowing sun/moon disc & night starfield!
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0a1226) },
        midColor: { value: new THREE.Color(0x1d2b4e) },
        horizonColor: { value: new THREE.Color(0x6b3a4f) },
        sunDir: { value: new THREE.Vector3(-0.58, 0.16, -0.79).normalize() },
        sunColor: { value: new THREE.Color(0xff9b4a) },
        uNightAmount: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float uNightAmount;
        varying vec3 vLocalDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
          col = mix(col, topColor, smoothstep(0.22, 0.78, h));

          // Crisp pinpoint night stars above horizon (Night mode only!)
          if (uNightAmount > 0.1 && dir.y > 0.06) {
            vec2 sp = vec2(atan(dir.z, dir.x) * 90.0, dir.y * 140.0);
            vec2 cell = floor(sp);
            vec2 f = fract(sp) - 0.5;
            float sr = hash21(cell);
            float dotStar = smoothstep(0.18, 0.02, length(f)) * step(0.994, sr);
            float fade = smoothstep(0.06, 0.28, dir.y);
            col += vec3(0.88, 0.94, 1.0) * dotStar * fade * uNightAmount;
          }

          // Completely NaN-safe sun/moon glow + crisp luminous disc (never black!)
          float d = max(dot(dir, normalize(sunDir)), 0.0001);
          float halo = pow(d, 7.0) * 0.42;
          float corona = pow(d, 48.0) * 0.65;
          float disc = smoothstep(0.9968, 0.9990, d) * 0.95;
          float above = smoothstep(-0.08, 0.06, dir.y);
          col += sunColor * (halo + corona + disc) * above;

          // Strictly clamp so Bloom / OutputPass never see NaN or runaway HDR blackness
          col = clamp(col, vec3(0.0), vec3(1.85));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(2800, 36, 22), mat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);
    return mat;
  }

  _initRain() {
    this.rainCount = this.isMobile ? 200 : 450;
    const positions = new Float32Array(this.rainCount * 6);
    this.rainSeeds = [];
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeeds.push({
        x: (Math.random() - 0.5) * 58,
        y: Math.random() * 26,
        z: (Math.random() - 0.5) * 58,
        spd: 24 + Math.random() * 14,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
    this.sprayTimer = 0;
  }

  _updateRain(dt) {
    if (!this.rainLines || this.weather !== 'rain') return;
    const pos = this.rainLines.geometry.attributes.position.array;
    const cp = this.camera.position;
    const fwd = new THREE.Vector3(Math.sin(this.physics.heading), 0, Math.cos(this.physics.heading));
    const tilt = Math.min(2.6, this.physics.speedMs * 0.042);

    for (let i = 0; i < this.rainCount; i++) {
      const s = this.rainSeeds[i];
      s.y -= s.spd * dt;
      if (s.y < -4) {
        s.y = 22 + Math.random() * 6;
        s.x = (Math.random() - 0.5) * 58;
        s.z = (Math.random() - 0.5) * 58;
      }
      const bx = cp.x + s.x;
      const by = cp.y + s.y - 6;
      const bz = cp.z + s.z;
      const o = i * 6;
      pos[o] = bx;
      pos[o + 1] = by;
      pos[o + 2] = bz;
      pos[o + 3] = bx - fwd.x * tilt;
      pos[o + 4] = by + 1.55;
      pos[o + 5] = bz - fwd.z * tilt;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  _vibrate(pattern) {
    if (this.settings.haptics && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Safe fallback on unsupported browsers
      }
    }
  }

  setSeasonPreset(preset) {
    this.seasonPreset = preset;
    if (preset === 'clear') {
      this.timeOfDay = 'day';
      this.setWeather('clear');
    } else if (preset === 'rain') {
      this.timeOfDay = 'dusk';
      this.setWeather('rain');
    } else if (preset === 'mist') {
      this.timeOfDay = 'dusk';
      this.setWeather('mist');
    } else if (preset === 'night') {
      this.timeOfDay = 'night';
      this.setWeather('clear');
    }
    const isDay = this.timeOfDay === 'day';
    const isNight = this.timeOfDay === 'night';
    this._rebuildEnvMap(isDay ? 'day' : 'dusk');
    this.hemiLight.color.setHex(isDay ? 0xeef6ff : isNight ? 0x2c4170 : 0x5d7aa8);
    this.hemiLight.groundColor.setHex(isDay ? 0x454a42 : 0x1a1e28);
    this.hemiLight.intensity = isDay ? 1.35 : isNight ? 0.65 : 1.0;
    this.dirLight.color.setHex(isDay ? 0xfff5e0 : isNight ? 0x99bcff : 0xc0d2f0);
    this.dirLight.intensity = isDay ? 2.5 : isNight ? 1.0 : 1.6;
    this.rimLight.intensity = isDay ? 0.25 : isNight ? 0.32 : 0.55;
    this.renderer.toneMappingExposure = isDay ? 1.02 : isNight ? 1.05 : 1.08;
    this.bloomPass.strength = isDay ? 0.14 : isNight ? 0.36 : 0.30;
    this._emitHud(false);
  }

  setWeather(weather) {
    this.weather = weather;
    this.settings.weather = weather;
    saveSettings(this.settings);
    if (this.rainLines) this.rainLines.visible = weather === 'rain';
    this.physics.weatherGrip = weather === 'rain' ? 0.86 : weather === 'mist' ? 0.96 : 1.0;
    this.audio.setRainAmbience(weather === 'rain');
    this._applyTrackMood();
  }

  updateSettings(partial) {
    this.settings = { ...this.settings, ...partial };
    saveSettings(this.settings);
    this.audio.setVolumes({
      master: this.settings.masterVol,
      engine: this.settings.engineVol,
      sfx: this.settings.sfxVol,
    });
    if (partial.graphicsPreset) {
      this.applyGraphicsPreset(partial.graphicsPreset);
    }
    if (partial.weather) {
      this.setWeather(partial.weather);
    }
  }

  applyGraphicsPreset(preset) {
    const resolved = preset === 'auto' ? (this.isMobile ? 'medium' : 'high') : preset;
    const cfgMap = {
      low: { pr: 1.0, shadow: 512, bloom: false, cubeRate: 0, blur: false, exposure: 1.04 },
      medium: { pr: 1.25, shadow: 1024, bloom: true, bloomScale: 0.5, cubeRate: 0, blur: false, exposure: 1.06 },
      high: { pr: Math.min(window.devicePixelRatio || 1, 1.75), shadow: 2048, bloom: true, bloomScale: 0.75, cubeRate: 0.28, blur: true, exposure: 1.08 },
      ultra: { pr: Math.min(window.devicePixelRatio || 1, 2.0), shadow: 2048, bloom: true, bloomScale: 1.0, cubeRate: 0.14, blur: true, exposure: 1.1 },
    };
    const cfg = cfgMap[resolved] || cfgMap.high;
    this.activeCubeRate = cfg.cubeRate;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.pr));
    this.dirLight.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    if (this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
      this.dirLight.shadow.map = null;
    }
    this.bloomPass.enabled = cfg.bloom;
    if (cfg.bloom && cfg.bloomScale) {
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.bloomPass.setSize(Math.max(1, Math.floor(w * cfg.bloomScale)), Math.max(1, Math.floor(h * cfg.bloomScale)));
    }
    if (this.blurPass) this.blurPass.enabled = cfg.blur;
    this.renderer.toneMappingExposure = cfg.exposure;
    if (this.car && this.cubeRT) {
      this.car.setEnvMap(cfg.cubeRate > 0 ? this.cubeRT.texture : null);
    }
  }

  togglePause() {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.paused = true;
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
      this._emitHud(false);
    } else if (this.phase === 'paused') {
      this.resume();
    }
  }

  resume() {
    if (this.phase === 'paused') {
      this.paused = false;
      this.phase = this.phaseBeforePause || 'racing';
      this.lastTime = performance.now();
      this._emitHud(false);
    }
  }

  _initParticles() {
    this.smokeTex = createSmokeSprite();
    this.sparkTex = createGlowSprite();

    this.smokePool = [];
    for (let i = 0; i < (this.isMobile ? 36 : 64); i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: 0xd0d8e4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.smokePool.push({ sprite: sp, vel: new THREE.Vector3(), life: 0, maxLife: 1 });
    }
    this.smokeCursor = 0;
    this.smokeSpawnTimer = 0;

    this.sparkPool = [];
    for (let i = 0; i < (this.isMobile ? 28 : 48); i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0xffa62b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      this.sparkPool.push({ sprite: sp, vel: new THREE.Vector3(), life: 0, maxLife: 0.35 });
    }
    this.sparkCursor = 0;
  }

  _initSkidMarks() {
    this.maxSkids = this.isMobile ? 400 : 700;
    this.skidCursor = 0;
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, zeroM);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidMesh);
    this.skidTimer = 0;
    this.skidDummy = new THREE.Object3D();
  }

  _clearSkids() {
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, zeroM);
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  _spawnSmoke(pos, intensity) {
    // Layered volumetric-style drift smoke: dense warm-lit core + lighter billowing outer plume
    const layers = this.isMobile ? 1 : 2;
    for (let l = 0; l < layers; l++) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
      p.life = 0;
      p.maxLife = (l === 0 ? 0.55 : 0.82) + Math.random() * 0.35;
      p.sprite.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.45, l * 0.14, (Math.random() - 0.5) * 0.45)
      );
      const startSz = l === 0 ? 0.72 : 1.05;
      p.sprite.scale.set(startSz, startSz, 1);
      p.sprite.material.color.setHex(l === 0 ? 0xe6d8d4 : 0xc4d0e0);
      p.sprite.material.opacity = (l === 0 ? 0.38 : 0.22) * intensity;
      p.sprite.material.rotation = Math.random() * Math.PI * 2;
      p.sprite.visible = true;
      p.vel.set((Math.random() - 0.5) * 1.9, 1.05 + Math.random() * 1.15, (Math.random() - 0.5) * 1.9);
    }
  }

  _spawnSparks(pos, normal, count = 10) {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
      p.life = 0;
      p.maxLife = 0.22 + Math.random() * 0.25;
      p.sprite.position.copy(pos);
      const sz = 0.38 + Math.random() * 0.35;
      p.sprite.scale.set(sz, sz, 1);
      p.sprite.material.opacity = 1.0;
      p.sprite.visible = true;
      p.vel.set(
        normal.x * (5 + Math.random() * 8) + (Math.random() - 0.5) * 9,
        2.5 + Math.random() * 6,
        normal.z * (5 + Math.random() * 8) + (Math.random() - 0.5) * 9
      );
    }
  }

  _addSkidPair() {
    const up = this.physics.trackSample ? this.physics.trackSample.up : new THREE.Vector3(0, 1, 0);
    for (const off of this.car.rearWheelOffsets) {
      const wp = off.clone().applyQuaternion(this.physics.orientation).add(this.physics.visualPos);
      wp.addScaledVector(up, 0.025);
      this.skidDummy.position.copy(wp);
      this.skidDummy.quaternion.copy(this.physics.orientation);
      this.skidDummy.scale.set(1, 1, 1);
      this.skidDummy.updateMatrix();
      this.skidMesh.setMatrixAt(this.skidCursor, this.skidDummy.matrix);
      this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------- PUBLIC API ----------------
  selectVehicle(vehicleId, paintOverride = null) {
    const v = getVehicleById(vehicleId);
    this.currentVehicle = v;
    this.currentPaint = paintOverride || v.defaultColor;

    const pos = this.physics.visualPos.clone();
    const quat = this.physics.orientation.clone();
    this.scene.remove(this.car.root);
    this.car = buildSportsCar(v, this.currentPaint);
    if (this.cubeRT) this.car.setEnvMap(this.cubeRT.texture);
    this.car.root.position.copy(pos);
    this.car.root.quaternion.copy(quat);
    this.scene.add(this.car.root);

    this.physics.setVehicleProfile(v);
    this.audio.setEvMode(!!v.isEv);
    this._spawnRivals();
    this._emitHud(false);
    return { vehicle: v, paintColor: this.currentPaint };
  }

  setPaintColor(hex) {
    this.currentPaint = hex;
    this.car.setPaintColor(hex);
  }

  cycleVehicle(dir = 1) {
    const idx = VEHICLES.findIndex((v) => v.id === this.currentVehicle.id);
    const next = VEHICLES[(idx + dir + VEHICLES.length) % VEHICLES.length];
    return this.selectVehicle(next.id, next.defaultColor);
  }

  selectTrack(trackId) {
    const tr = getTrackById(trackId);
    this.currentTrackId = tr.id;

    this.scene.remove(this.track.group);
    this.track.dispose();
    this.track = buildTrack(tr.id, this.maxAniso);
    this.scene.add(this.track.group);
    this._applyTrackMood();

    this.physics.setTrack(this.track);
    this._clearSkids();
    this._spawnRivals();
    this._snapCamera();
    this._emitHud(true);
    return tr;
  }

  startRace() {
    this.audio.unlock();
    this.paused = false;
    this.physics.resetToStart();
    this._clearSkids();
    this._spawnRivals();
    this.finishStandings = [];
    this.recordResult = null;
    this.driftCombo = 1;
    this.driftActiveScore = 0;
    this.driftTotalScore = 0;
    this.driftChainTimer = 0;
    this.driftLostTimer = 0;
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownNum = 4;
    this.nearMissTimer = 0;
    this._snapCamera();
    this._emitHud(true);
  }

  openGarage() {
    this.paused = false;
    this.phase = 'garage';
    this.physics.resetToStart();
    this._spawnRivals();
    this.nearMissTimer = 0;
    this._emitHud(true);
  }

  toggleTimeOfDay() {
    const order = ['dusk', 'day', 'night'];
    this.timeOfDay = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    const isDay = this.timeOfDay === 'day';
    const isNight = this.timeOfDay === 'night';
    this._rebuildEnvMap(isDay ? 'day' : 'dusk');
    this._applyTrackMood();
    this.hemiLight.color.setHex(isDay ? 0xeef6ff : isNight ? 0x2c4170 : 0x5d7aa8);
    this.hemiLight.groundColor.setHex(isDay ? 0x454a42 : 0x1a1e28);
    this.hemiLight.intensity = isDay ? 1.35 : isNight ? 0.65 : 1.0;
    this.dirLight.color.setHex(isDay ? 0xfff5e0 : isNight ? 0x99bcff : 0xc0d2f0);
    this.dirLight.intensity = isDay ? 2.5 : isNight ? 1.0 : 1.6;
    this.rimLight.intensity = isDay ? 0.25 : isNight ? 0.32 : 0.55;
    this.renderer.toneMappingExposure = isDay ? 1.02 : isNight ? 1.05 : 1.08;
    this.bloomPass.strength = isDay ? 0.14 : isNight ? 0.36 : 0.30;
    return this.timeOfDay;
  }

  toggleCameraMode() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % CAMERA_MODES.length;
    return CAMERA_MODES[this.cameraModeIndex];
  }

  toggleMute() {
    this.audio.unlock();
    const next = !this.audio.muted;
    this.audio.setMuted(next);
    return next;
  }

  resetCar() {
    if (this.phase === 'racing') {
      this.startRace();
    } else {
      this.physics.resetToStart();
      this._snapCamera();
    }
  }

  setTouchInput(key, active) {
    this.audio.unlock();
    this.input[key] = active;
  }

  setGyroSteer(val) {
    this.input.gyroSteer = THREE.MathUtils.clamp(val, -1, 1);
  }

  handleKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.unlock();
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.throttle = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.brake = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = true;
        break;
      case 'Space':
        this.input.handbrake = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.nos = true;
        break;
      case 'KeyC':
        if (!e.repeat) this.toggleCameraMode();
        break;
      case 'KeyR':
        if (!e.repeat) this.resetCar();
        break;
      case 'KeyM':
        if (!e.repeat) this.toggleMute();
        break;
      case 'KeyT':
        if (!e.repeat) this.toggleTimeOfDay();
        break;
      case 'Escape':
      case 'KeyP':
        if (!e.repeat) this.togglePause();
        break;
      case 'BracketRight':
        if (!e.repeat && this.phase !== 'finished') {
          this.cycleVehicle(1);
        }
        break;
      case 'BracketLeft':
        if (!e.repeat && this.phase !== 'finished') {
          this.cycleVehicle(-1);
        }
        break;
      default:
        break;
    }
  }

  handleKeyUp(e) {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.input.throttle = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.input.brake = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.input.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.input.right = false;
        break;
      case 'Space':
        this.input.handbrake = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.input.nos = false;
        break;
      default:
        break;
    }
  }

  handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    const bs = this.isMobile ? 0.5 : 1.0;
    this.bloomPass.setSize(Math.max(1, Math.floor(w * bs)), Math.max(1, Math.floor(h * bs)));
  }

  _updateRivals(dt) {
    const p = this.physics;
    const playerProgress = (p.lap - 1) + (p.trackSample ? (p.trackSample.t > 0.9 && !p.passedHalfway ? p.trackSample.t - 1 : p.trackSample.t) : 0);
    const isRacing = this.phase === 'racing' || this.phase === 'finished';

    for (const r of this.rivals) {
      r.nearMissCooldown = Math.max(0, r.nearMissCooldown - dt);
      const sample = this.track.sampleAtT(r.t);

      if (isRacing) {
        // Subtle rubber-banding so packs stay exciting!
        const rProgress = (r.lap - 1) + (r.t > 0.9 && !r.passedHalfway ? r.t - 1 : r.t);
        const diff = playerProgress - rProgress; // + means player ahead
        const rubber = THREE.MathUtils.clamp(diff * 22, -7.5, 9.0);
        const curveSlow = Math.min(20, Math.abs(sample.curvature) * 1800);
        const targetSpd = Math.max(24, r.baseMaxMs + rubber - curveSlow);
        r.speedMs = THREE.MathUtils.lerp(r.speedMs, targetSpd, 1 - Math.exp(-1.5 * dt));

        // Gentle lane weaving across wide 4-lane highway
        r.laneTimer -= dt;
        if (r.laneTimer <= 0) {
          r.laneTimer = 2.6 + Math.random() * 3.0;
          r.laneTarget = (Math.random() - 0.5) * 11.2;
        }
        r.lateral = THREE.MathUtils.lerp(r.lateral, r.laneTarget, 1 - Math.exp(-1.8 * dt));

        r.t = (r.t + (r.speedMs * dt) / this.track.totalLength) % 1;
        if (r.t > 0.4 && r.t < 0.65) r.passedHalfway = true;
        if (r.lastT > 0.85 && r.t < 0.15 && r.passedHalfway) {
          r.lap += 1;
          r.passedHalfway = false;
          if (r.lap > TOTAL_LAPS && !r.finished) {
            r.finished = true;
            r.finishTimeMs = p.raceTime;
          }
        }
        r.lastT = r.t;

        // Player car-to-rival bump deflection + Near-Miss NOS bonus!
        if (this.phase === 'racing') {
          const dx = p.visualPos.x - r.worldPos.x;
          const dz = p.visualPos.z - r.worldPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 2.85 && dist > 0.01) {
            // Solid gentle bump deflection
            const nx = dx / dist;
            const nz = dz / dist;
            const push = (2.85 - dist) * 0.6;
            p.body.position.x += nx * push;
            p.body.position.z += nz * push;
            p.body.velocity.x += nx * 4.5;
            p.body.velocity.z += nz * 4.5;
            this.shakeAmount = Math.max(this.shakeAmount, 0.25);
            this._spawnSparks(r.worldPos.clone().add(new THREE.Vector3(0, 0.6, 0)), new THREE.Vector3(nx, 0.3, nz), 8);
            this.audio.playImpact(0.45);
            this._vibrate(40);
            if (this.driftActiveScore > 40) {
              this.driftActiveScore = 0;
              this.driftCombo = 1;
              this.driftLostTimer = 1.0;
            }
          } else if (dist < 6.4 && p.speedKmh > 90 && r.nearMissCooldown <= 0) {
            r.nearMissCooldown = 3.2;
            p.grantNos(0.18);
            this.nearMissTimer = 1.35;
            this.audio.playNearMiss();
            this._vibrate(22);
          }
        }
      } else {
        r.speedMs = 0;
      }

      const nextSample = this.track.sampleAtT(r.t);
      const pos = nextSample.pos.clone().addScaledVector(nextSample.right, r.lateral);
      r.worldPos.copy(pos);
      r.heading = Math.atan2(nextSample.tan.x, nextSample.tan.z);

      const up = nextSample.up;
      const fwd = nextSample.tan;
      const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
      r.car.root.position.copy(pos);
      r.car.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));

      r.car.updateVisuals({
        speed: r.speedMs,
        steerAngle: THREE.MathUtils.clamp(-nextSample.curvature * 24, -0.35, 0.35),
        isBraking: false,
        isNos: r.speedMs > 62,
        pitch: 0,
        roll: 0,
        dt,
        isDay: this.timeOfDay === 'day',
      });
    }

    // Rank all 4 racers
    const racers = [
      {
        name: this.currentVehicle.shortName,
        isPlayer: true,
        progress: playerProgress,
        timeMs: p.raceTime,
        lap: Math.min(TOTAL_LAPS, p.lap),
      },
      ...this.rivals.map((r) => ({
        name: r.name,
        isPlayer: false,
        progress: (r.lap - 1) + (r.t > 0.9 && !r.passedHalfway ? r.t - 1 : r.t),
        timeMs: r.finishTimeMs ?? p.raceTime,
        lap: Math.min(TOTAL_LAPS, r.lap),
      })),
    ];
    racers.sort((a, b) => b.progress - a.progress);
    this.position = racers.findIndex((x) => x.isPlayer) + 1;
    this._standingsCache = racers;
  }

  _snapCamera() {
    const p = this.physics;
    const back = new THREE.Vector3(-Math.sin(p.heading), 0, -Math.cos(p.heading));
    this.camPos.copy(p.visualPos).addScaledVector(back, 7.6).add(new THREE.Vector3(0, 2.85, 0));
    this.camLook.copy(p.visualPos).addScaledVector(back, -12).add(new THREE.Vector3(0, 1.15, 0));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (this.skyDome) this.skyDome.position.copy(this.camera.position);
  }

  _updateCamera(dt) {
    const p = this.physics;
    const isPortrait = this.camera.aspect < 0.92;
    const portraitFovBoost = isPortrait
      ? THREE.MathUtils.clamp((0.92 - this.camera.aspect) * 44, 0, 22)
      : 0;

    if (this.phase === 'garage') {
      // Cinematic Live B-Roll camera sweeping smoothly around the cruising hero car!
      this.garageAngle += dt * 0.18;
      const d = this.currentVehicle.dims;
      const baseR = Math.max(7.6, d.length * 1.62) + Math.sin(this.garageAngle * 0.65) * 1.1;
      const radius = isPortrait ? baseR * 1.48 : baseR;
      const orbitHeading = p.heading + Math.PI * 0.72 + Math.sin(this.garageAngle * 0.9) * 0.75;
      this._vLook.copy(p.visualPos);
      // Shift look target down slightly in portrait so car frames nicely in the upper-middle window!
      this._vLook.y += d.groundClearance + d.bodyHeight * (isPortrait ? -0.35 : 0.72);
      this._vPos.set(
        p.visualPos.x + Math.sin(orbitHeading) * radius,
        p.visualPos.y + (isPortrait ? 3.2 : 1.85) + d.cabinHeight * 0.45 + Math.cos(this.garageAngle * 0.5) * 0.35,
        p.visualPos.z + Math.cos(orbitHeading) * radius
      );
      this.camPos.lerp(this._vPos, 1 - Math.exp(-4.5 * dt));
      this.camLook.lerp(this._vLook, 1 - Math.exp(-6.5 * dt));
      const targetGarageFov = isPortrait ? 60 : 48;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetGarageFov, 1 - Math.exp(-4 * dt));
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase === 'finished') {
      this.garageAngle += dt * 0.22;
      const d = this.currentVehicle.dims;
      const radius = Math.max(7.2, d.length * 1.54) * (isPortrait ? 1.38 : 1.0);
      const orbitHeading = p.heading + this.garageAngle + Math.PI * 0.16;
      this._vLook.copy(p.visualPos);
      this._vLook.y += d.groundClearance + d.bodyHeight * 0.65;
      this._vPos.set(
        p.visualPos.x + Math.sin(orbitHeading) * radius,
        p.visualPos.y + (isPortrait ? 2.8 : 2.05) + d.cabinHeight * 0.5,
        p.visualPos.z + Math.cos(orbitHeading) * radius
      );
      this.camPos.lerp(this._vPos, 1 - Math.exp(-5.0 * dt));
      this.camLook.lerp(this._vLook, 1 - Math.exp(-6.0 * dt));
      const finishFov = isPortrait ? 58 : 46;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, finishFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    const mode = CAMERA_MODES[this.cameraModeIndex];
    this._vFwd.set(Math.sin(p.heading), 0, Math.cos(p.heading));
    this._vRight.set(Math.cos(p.heading), 0, -Math.sin(p.heading));
    const fwd = this._vFwd;
    const right = this._vRight;
    const speedFrac = THREE.MathUtils.clamp(p.speedKmh / 270, 0, 1);

    const baseFov = (mode === 'HOOD' ? 66 : mode === 'FAR' ? 60 : 58) + portraitFovBoost;
    const targetFov = baseFov + speedFrac * (isPortrait ? 11.5 : 16.5) + (p.isNosActive ? 8.5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.2 * dt));
    this.camera.updateProjectionMatrix();

    const nosShake = p.isNosActive ? 0.14 : 0;
    const spdShake = speedFrac > 0.7 ? (speedFrac - 0.7) * 0.12 : 0;
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);
    const totalShake = nosShake + spdShake + this.shakeAmount;
    const sx = (Math.random() - 0.5) * totalShake;
    const sy = (Math.random() - 0.5) * totalShake;

    if (mode === 'HOOD') {
      this._vPos.set(0, 1.38, 0.95).applyQuaternion(p.orientation).add(p.visualPos);
      this._vLook.set(0, 1.25, 24).applyQuaternion(p.orientation).add(p.visualPos);
      this.camera.position.set(this._vPos.x + sx * 0.5, this._vPos.y + sy * 0.5, this._vPos.z);
      this.camera.lookAt(this._vLook);
      return;
    }

    const baseDist = mode === 'FAR' ? 9.6 : 7.0;
    const baseHeight = mode === 'FAR' ? 3.55 : 2.68;
    const dist = baseDist + (isPortrait ? 2.4 : 0);
    const height = baseHeight + (isPortrait ? 1.55 : 0);
    const pullBack = dist + speedFrac * 1.15 + (p.isNosActive ? 0.75 : 0);
    const lookAheadOffset = p.yawRate * (isPortrait ? 1.1 : 1.4);
    const driftSwing = THREE.MathUtils.clamp(p.lateralSpeed * 0.12, -1.35, 1.35);

    this._vPos
      .copy(p.visualPos)
      .addScaledVector(fwd, -pullBack)
      .addScaledVector(right, driftSwing + lookAheadOffset * 0.4);
    this._vPos.y += height;

    this._vLook
      .copy(p.visualPos)
      .addScaledVector(fwd, isPortrait ? 16.5 : 11.5)
      .addScaledVector(right, lookAheadOffset * 1.8);
    // In portrait, look slightly lower so the ENTIRE car, taillights & NOS flames sit cleanly ABOVE the bottom controls!
    this._vLook.y += isPortrait ? -1.35 : 1.18;

    this.camPos.lerp(this._vPos, 1 - Math.exp(-9.0 * dt));
    this.camLook.lerp(this._vLook, 1 - Math.exp(-13.5 * dt));

    const targetRoll = THREE.MathUtils.clamp(-p.yawRate * 0.028, -0.055, 0.055);
    this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, 1 - Math.exp(-7 * dt));

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
    this.camera.rotateZ(this.camRoll);
  }

  _updateParticles(dt) {
    for (const p of this.smokePool) {
      if (!p.sprite.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.sprite.visible = false;
        continue;
      }
      const frac = p.life / p.maxLife;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.material.rotation += dt * 0.8;
      const sz = 0.72 + frac * 3.1;
      p.sprite.scale.set(sz, sz, 1);
      p.sprite.material.opacity = (1 - frac) * 0.36;
    }

    for (const p of this.sparkPool) {
      if (!p.sprite.visible) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.sprite.visible = false;
        continue;
      }
      const frac = p.life / p.maxLife;
      p.vel.y -= 18 * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.material.opacity = 1 - frac;
    }
  }

  _emitHud(includeMinimap = false) {
    const p = this.physics;
    const payload = {
      phase: this.phase,
      countdownText:
        this.phase === 'countdown'
          ? this.countdownTimer > 0.2
            ? String(Math.ceil(this.countdownTimer))
            : 'GO!'
          : '',
      speedKmh: Math.round(p.speedKmh),
      gear: p.gear,
      rpmNorm: p.rpmNorm,
      nos: p.nos,
      sector: p.trackSample ? p.trackSample.sector : this.track.trackDef.sectors[0].name,
      lap: Math.min(TOTAL_LAPS, p.lap),
      totalLaps: TOTAL_LAPS,
      position: this.position,
      raceTimeMs: p.raceTime,
      currentLapMs: p.currentLapMs,
      bestLapMs: p.bestLapMs,
      standings: this.finishStandings.length ? this.finishStandings : this._standingsCache || [],
      carMapPos: this.track.worldToMinimap(p.visualPos.x, p.visualPos.z),
      carHeading: p.heading,
      rivalMapDots: this.rivals.map((r) => ({
        pos: this.track.worldToMinimap(r.worldPos.x, r.worldPos.z),
        color: r.paint,
      })),
      timeOfDay: this.timeOfDay,
      cameraMode: CAMERA_MODES[this.cameraModeIndex],
      isDrifting: p.driftAmount > 0.25,
      driftMeters: Math.round(this.driftMeters),
      driftCombo: this.driftCombo,
      driftActiveScore: Math.round(this.driftActiveScore),
      driftTotalScore: Math.round(this.driftTotalScore),
      driftLost: this.driftLostTimer > 0,
      isNosActive: p.isNosActive,
      nearMissActive: this.nearMissTimer > 0,
      topSpeedKmh: Math.round(p.topSpeedKmh),
      weather: this.weather,
      seasonPreset: this.seasonPreset,
      fps: Math.round(this.fpsValue),
      mapRecord: getMapRecord(this.currentTrackId),
      recordResult: this.recordResult,
      muted: this.audio.muted,
      vehicleId: this.currentVehicle.id,
      paintColor: this.currentPaint,
      trackId: this.currentTrackId,
    };
    if (includeMinimap) {
      payload.minimapPoints = this.track.minimapPoints;
    }
    this.onHudUpdate?.(payload);
  }

  _loop(now) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this._loop(t));

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.033);

    // Smooth FPS counter
    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.fpsValue = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.phase === 'paused') {
      this.audio.update({
        rpmNorm: 0.16,
        gear: 1,
        throttle: 0,
        driftAmount: 0,
        isNos: false,
        speedKmh: 0,
        paused: true,
        dt,
      });
      this.composer.render();
      return;
    }

    this.nearMissTimer = Math.max(0, this.nearMissTimer - dt);
    this.driftLostTimer = Math.max(0, this.driftLostTimer - dt);

    // Handle 3... 2... 1... GO! countdown
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num < this.lastCountdownNum && num >= 1 && num <= 3) {
        this.lastCountdownNum = num;
        this.audio.playCountdownBeep(false);
        this._vibrate(25);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.audio.playCountdownBeep(true);
        this._vibrate([45, 30, 80]);
      }
    }

    // Step player physics (or cruise smoothly along the spline during Live B-Roll Title Screen!)
    const frozen = this.phase === 'garage' || this.phase === 'countdown' || this.phase === 'finished';
    const p = this.physics;
    if (this.phase === 'garage') {
      const cruiseMs = 26.5; // ~95 KM/H silky cinematic B-roll cruise!
      this.brollT = (this.brollT + (cruiseMs * dt) / this.track.totalLength) % 1;
      const sample = this.track.sampleAtT(this.brollT);
      p.visualPos.copy(sample.pos).addScaledVector(sample.right, -2.1);
      p.heading = Math.atan2(sample.tan.x, sample.tan.z);
      p.forwardSpeed = cruiseMs;
      p.steerAngle = THREE.MathUtils.clamp(-sample.curvature * 32, -0.32, 0.32);
      this._vRight.crossVectors(sample.up, sample.tan).normalize();
      this._mBasis.makeBasis(this._vRight, sample.up, sample.tan);
      p.orientation.setFromRotationMatrix(this._mBasis);
    } else {
      p.step(dt, { ...this.input, frozen });
    }

    // NOS ignition haptic pulse
    if (p.isNosActive && !this.lastNosState && !frozen) {
      this._vibrate(30);
    }
    this.lastNosState = p.isNosActive && !frozen;

    // Lap chime / 3-lap Finish + localStorage NEW RECORD check!
    if (p.lapCompletedFlag && this.phase === 'racing') {
      if (p.lap > TOTAL_LAPS) {
        this.phase = 'finished';
        this.finishStandings = [...(this._standingsCache || [])];
        this.recordResult = recordRaceResult(this.currentTrackId, {
          bestLapMs: p.bestLapMs,
          raceTimeMs: p.raceTime,
          topSpeedKmh: p.topSpeedKmh,
          driftScore: this.driftTotalScore,
        });
        this.audio.playLapChime(true);
        this._vibrate([70, 40, 70, 40, 120]);
        this._emitHud(false);
      } else {
        this.audio.playLapChime(false);
        this._vibrate(40);
      }
    }

    // Update AI rivals
    this._updateRivals(dt);

    // Sync player car mesh
    this.car.root.position.copy(p.visualPos);
    this.car.root.quaternion.copy(p.orientation);
    this.car.updateVisuals({
      speed: p.forwardSpeed,
      steerAngle: p.steerAngle,
      isBraking: p.isBraking,
      isNos: p.isNosActive && !frozen,
      pitch: p.pitch,
      roll: p.roll,
      dt,
      isDay: this.timeOfDay === 'day',
    });

    if (p.lastImpact && this.phase === 'racing') {
      this._spawnSparks(p.lastImpact.pos, p.lastImpact.normal, 12);
      this.shakeAmount = Math.max(this.shakeAmount, 0.35 * p.lastImpact.strength);
      this.audio.playImpact(p.lastImpact.strength);
      this._vibrate(Math.round(35 + p.lastImpact.strength * 55));
      if (this.driftActiveScore > 40) {
        this.driftActiveScore = 0;
        this.driftCombo = 1;
        this.driftLostTimer = 1.0;
      }
    }

    // Drift combo accumulation & banking extra NOS refill on clean finish!
    if (p.driftAmount > 0.22 && p.speedKmh > 30 && this.phase === 'racing') {
      this.driftMeters += p.speedMs * dt;
      this.driftActiveScore += p.speedMs * dt * 4.5;
      this.driftChainTimer = 1.8;
      if (this.driftActiveScore > 550) this.driftCombo = 3;
      else if (this.driftActiveScore > 220) this.driftCombo = 2;

      this.smokeSpawnTimer += dt;
      if (this.smokeSpawnTimer > (this.isMobile ? 0.055 : 0.032)) {
        this.smokeSpawnTimer = 0;
        for (const off of this.car.rearWheelOffsets) {
          const wp = off.clone().applyQuaternion(p.orientation).add(p.visualPos);
          wp.y += 0.16;
          this._spawnSmoke(wp, p.driftAmount);
        }
      }
      this.skidTimer += dt;
      if (this.skidTimer > (this.isMobile ? 0.042 : 0.028)) {
        this.skidTimer = 0;
        this._addSkidPair();
      }
    } else {
      if (this.driftChainTimer > 0) {
        this.driftChainTimer -= dt;
        if (this.driftChainTimer <= 0 && this.driftActiveScore > 0) {
          const banked = this.driftActiveScore * this.driftCombo;
          this.driftTotalScore += banked;
          // Reward clean drift combo with bonus NOS refill!
          p.grantNos(Math.min(0.28, (banked / 2400) * 0.28));
          this.driftActiveScore = 0;
          this.driftCombo = 1;
          this.driftMeters = 0;
        }
      }
    }

    // Subtle tire water-spray mist in Monsoon Rain mode
    if (this.weather === 'rain' && p.speedKmh > 45 && this.phase === 'racing') {
      this.sprayTimer += dt;
      if (this.sprayTimer > (this.isMobile ? 0.09 : 0.055)) {
        this.sprayTimer = 0;
        for (const off of this.car.rearWheelOffsets) {
          const wp = off.clone().applyQuaternion(p.orientation).add(p.visualPos);
          wp.y += 0.22;
          this._spawnSmoke(wp, 0.38);
        }
      }
    }

    const isDay = this.timeOfDay === 'day';
    this.dirLight.position.set(
      p.visualPos.x + (isDay ? 75 : 55),
      p.visualPos.y + (isDay ? 110 : 88),
      p.visualPos.z + (isDay ? 50 : -45)
    );
    this.dirLight.target.position.copy(p.visualPos);

    this.track.update(dt);
    this._updateParticles(dt);
    this._updateRain(dt);
    this._updateCamera(dt);
    // Keep sky dome locked directly around camera so it NEVER clips or exposes a black void!
    if (this.skyDome) {
      this.skyDome.position.copy(this.camera.position);
    }

    // Throttled CubeCamera update around hero car so glossy flake paint reflects live track lights & bridge!
    if (this.cubeCam && (this.activeCubeRate || 0) > 0) {
      this.cubeTimer += dt;
      const rate = this.phase === 'garage' ? 0.45 : this.activeCubeRate;
      if (this.cubeTimer >= rate) {
        this.cubeTimer = 0;
        this.cubeCam.position.copy(p.visualPos).add(new THREE.Vector3(0, 1.35, 0));
        this.car.root.visible = false;
        this.cubeCam.update(this.renderer, this.scene);
        this.car.root.visible = true;
      }
    }

    // Speed-sensitive radial motion blur ramp (strictly keeps hero car sharp!)
    if (this.blurPass) {
      const targetBlur =
        this.phase === 'racing'
          ? Math.max(0, (p.speedKmh - 135) / 185) * 0.036 + (p.isNosActive ? 0.032 : 0)
          : 0;
      this.blurPass.uniforms.uStrength.value = THREE.MathUtils.lerp(
        this.blurPass.uniforms.uStrength.value,
        targetBlur,
        1 - Math.exp(-8 * dt)
      );
    }

    this.audio.update({
      rpmNorm: this.phase === 'garage' ? 0.16 : p.rpmNorm,
      gear: p.gear,
      throttle: this.phase === 'garage' ? 0 : this.input.throttle ? 1 : 0,
      driftAmount: this.phase === 'racing' ? p.driftAmount : 0,
      isNos: p.isNosActive && !frozen,
      speedKmh: this.phase === 'garage' ? 0 : p.speedKmh,
      onCurb: this.phase === 'racing' && p.onCurb,
      dt,
      paused: this.phase === 'garage',
    });

    this.composer.render();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.04) {
      this.hudTimer = 0;
      this._emitHud(false);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('pointerdown', this._onPointerUnlock);
    this.audio.dispose();
    this.track.dispose();
    if (this.rainLines) {
      this.rainLines.geometry.dispose();
      this.rainLines.material.dispose();
    }
    if (this.cubeRT) this.cubeRT.dispose();
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
