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

    // Game phase: 'garage' | 'countdown' | 'racing' | 'finished'
    this.phase = 'garage';
    this.countdownTimer = 0;
    this.lastCountdownNum = 4;
    this.finishStandings = [];
    this.position = 1;
    this.nearMissTimer = 0;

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
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.25, 1600);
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
      this.cubeCam = new THREE.CubeCamera(1.5, 450, this.cubeRT);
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

    this.rivals = [];
    this._spawnRivals();

    // ---------------- PARTICLES & PERSISTENT SKID MARKS ----------------
    this._initParticles();
    this._initSkidMarks();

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
    this.track.setTimeOfDay(this.timeOfDay);
    if (isDay) {
      this.fog.color.setHex(0xb8ccd9);
      this.fog.density = tr.fogDensity * 0.6;
      this.skyMat.uniforms.topColor.value.setHex(0x1f6fb2);
      this.skyMat.uniforms.midColor.value.setHex(0x63a4d8);
      this.skyMat.uniforms.horizonColor.value.setHex(0xcbdbe8);
      this.skyMat.uniforms.sunColor.value.setHex(0xfff1c9);
    } else if (tr.mood === 'ghati') {
      this.fog.color.setHex(0x1b1222);
      this.fog.density = tr.fogDensity;
      this.skyMat.uniforms.topColor.value.setHex(0x09081a);
      this.skyMat.uniforms.midColor.value.setHex(0x281838);
      this.skyMat.uniforms.horizonColor.value.setHex(0x6e2b36);
      this.skyMat.uniforms.sunColor.value.setHex(0xff7728);
    } else if (tr.mood === 'forest') {
      this.fog.color.setHex(0x0a1714);
      this.fog.density = tr.fogDensity;
      this.skyMat.uniforms.topColor.value.setHex(0x040b12);
      this.skyMat.uniforms.midColor.value.setHex(0x0e2228);
      this.skyMat.uniforms.horizonColor.value.setHex(0x203235);
      this.skyMat.uniforms.sunColor.value.setHex(0xff8c42);
    } else {
      this.fog.color.setHex(0x0b1020);
      this.fog.density = tr.fogDensity;
      this.skyMat.uniforms.topColor.value.setHex(0x050814);
      this.skyMat.uniforms.midColor.value.setHex(0x101c36);
      this.skyMat.uniforms.horizonColor.value.setHex(0x2d243b);
      this.skyMat.uniforms.sunColor.value.setHex(0xff6b35);
    }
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
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x050814) },
        midColor: { value: new THREE.Color(0x101c36) },
        horizonColor: { value: new THREE.Color(0x2d243b) },
        sunDir: { value: new THREE.Vector3(-0.6, 0.12, -0.78).normalize() },
        sunColor: { value: new THREE.Color(0xff6b35) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.20, 0.72, h));
          float glow = pow(max(dot(dir, sunDir), 0.0), 10.0) * 0.42;
          float disc = smoothstep(0.9965, 0.9992, dot(dir, sunDir)) * 1.1;
          col += sunColor * (glow + disc) * smoothstep(-0.05, 0.08, dir.y);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), mat);
    this.scene.add(dome);
    return mat;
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
    this.physics.resetToStart();
    this._clearSkids();
    this._spawnRivals();
    this.finishStandings = [];
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownNum = 4;
    this.nearMissTimer = 0;
    this._snapCamera();
    this._emitHud(true);
  }

  openGarage() {
    this.phase = 'garage';
    this.physics.resetToStart();
    this._spawnRivals();
    this.nearMissTimer = 0;
    this._emitHud(true);
  }

  toggleTimeOfDay() {
    this.timeOfDay = this.timeOfDay === 'dusk' ? 'day' : 'dusk';
    this._rebuildEnvMap(this.timeOfDay);
    this._applyTrackMood();
    const isDay = this.timeOfDay === 'day';
    this.hemiLight.color.setHex(isDay ? 0xe8f3ff : 0x49689a);
    this.hemiLight.groundColor.setHex(isDay ? 0x3a3f38 : 0x1a1c24);
    this.hemiLight.intensity = isDay ? 1.25 : 0.9;
    this.dirLight.color.setHex(isDay ? 0xfff5e0 : 0x9fc2ff);
    this.dirLight.intensity = isDay ? 2.4 : 1.5;
    this.rimLight.intensity = isDay ? 0.2 : 0.45;
    this.renderer.toneMappingExposure = isDay ? 1.02 : 1.08;
    this.bloomPass.strength = isDay ? 0.16 : 0.34;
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
          } else if (dist < 6.4 && p.speedKmh > 90 && r.nearMissCooldown <= 0) {
            // High-speed Near-Miss NOS refill!
            r.nearMissCooldown = 3.2;
            p.grantNos(0.18);
            this.nearMissTimer = 1.35;
            this.audio.playNearMiss();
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
  }

  _updateCamera(dt) {
    const p = this.physics;

    if (this.phase === 'garage' || this.phase === 'finished') {
      this.garageAngle += dt * 0.22;
      const d = this.currentVehicle.dims;
      const radius = Math.max(7.2, d.length * 1.54);
      const orbitHeading = p.heading + this.garageAngle + Math.PI * 0.16;
      const camTarget = p.visualPos.clone().add(new THREE.Vector3(0, d.groundClearance + d.bodyHeight * 0.65, 0));
      const desired = p.visualPos
        .clone()
        .add(new THREE.Vector3(Math.sin(orbitHeading) * radius, 2.05 + d.cabinHeight * 0.5, Math.cos(orbitHeading) * radius));
      this.camPos.lerp(desired, 1 - Math.exp(-5.0 * dt));
      this.camLook.lerp(camTarget, 1 - Math.exp(-6.0 * dt));
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    const mode = CAMERA_MODES[this.cameraModeIndex];
    const fwd = new THREE.Vector3(Math.sin(p.heading), 0, Math.cos(p.heading));
    const right = new THREE.Vector3(Math.cos(p.heading), 0, -Math.sin(p.heading));
    const speedFrac = THREE.MathUtils.clamp(p.speedKmh / 270, 0, 1);

    const baseFov = mode === 'HOOD' ? 66 : mode === 'FAR' ? 60 : 58;
    const targetFov = baseFov + speedFrac * 16.5 + (p.isNosActive ? 9.5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.2 * dt));
    this.camera.updateProjectionMatrix();

    const nosShake = p.isNosActive ? 0.14 : 0;
    const spdShake = speedFrac > 0.7 ? (speedFrac - 0.7) * 0.12 : 0;
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);
    const totalShake = nosShake + spdShake + this.shakeAmount;
    const sx = (Math.random() - 0.5) * totalShake;
    const sy = (Math.random() - 0.5) * totalShake;

    if (mode === 'HOOD') {
      const hoodPos = new THREE.Vector3(0, 1.38, 0.95).applyQuaternion(p.orientation).add(p.visualPos);
      const hoodLook = new THREE.Vector3(0, 1.25, 24).applyQuaternion(p.orientation).add(p.visualPos);
      this.camera.position.copy(hoodPos).add(new THREE.Vector3(sx * 0.5, sy * 0.5, 0));
      this.camera.lookAt(hoodLook);
      return;
    }

    const dist = mode === 'FAR' ? 9.6 : 7.0;
    const height = mode === 'FAR' ? 3.55 : 2.68;
    const pullBack = dist + speedFrac * 1.15 + (p.isNosActive ? 0.75 : 0);
    const lookAheadOffset = p.yawRate * 1.4;
    const driftSwing = THREE.MathUtils.clamp(p.lateralSpeed * 0.12, -1.35, 1.35);

    const desiredPos = p.visualPos
      .clone()
      .addScaledVector(fwd, -pullBack)
      .addScaledVector(right, driftSwing + lookAheadOffset * 0.4)
      .add(new THREE.Vector3(0, height, 0));

    const desiredLook = p.visualPos
      .clone()
      .addScaledVector(fwd, 11.5)
      .addScaledVector(right, lookAheadOffset * 1.8)
      .add(new THREE.Vector3(0, 1.18, 0));

    this.camPos.lerp(desiredPos, 1 - Math.exp(-9.0 * dt));
    this.camLook.lerp(desiredLook, 1 - Math.exp(-13.5 * dt));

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
      isNosActive: p.isNosActive,
      nearMissActive: this.nearMissTimer > 0,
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
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.nearMissTimer = Math.max(0, this.nearMissTimer - dt);

    // Handle 3... 2... 1... GO! countdown
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num < this.lastCountdownNum && num >= 1 && num <= 3) {
        this.lastCountdownNum = num;
        this.audio.playCountdownBeep(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.audio.playCountdownBeep(true);
      }
    }

    // Step player physics
    const frozen = this.phase === 'garage' || this.phase === 'countdown' || this.phase === 'finished';
    this.physics.step(dt, { ...this.input, frozen });
    const p = this.physics;

    // Lap chime / 3-lap Finish transition!
    if (p.lapCompletedFlag && this.phase === 'racing') {
      if (p.lap > TOTAL_LAPS) {
        this.phase = 'finished';
        this.finishStandings = [...(this._standingsCache || [])];
        this.audio.playLapChime(true);
        this._emitHud(false);
      } else {
        this.audio.playLapChime(false);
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
    }

    if (p.driftAmount > 0.22 && p.speedKmh > 30 && this.phase === 'racing') {
      this.driftMeters += p.speedMs * dt;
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
    } else if (this.driftMeters > 0) {
      this.driftMeters = 0;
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
    this._updateCamera(dt);

    // Throttled CubeCamera update around hero car so glossy flake paint reflects live track lights & bridge!
    if (this.cubeCam) {
      this.cubeTimer += dt;
      if (this.cubeTimer >= (this.phase === 'garage' ? 0.45 : 0.24)) {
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
      rpmNorm: p.rpmNorm,
      gear: p.gear,
      throttle: this.input.throttle ? 1 : 0,
      driftAmount: this.phase === 'racing' ? p.driftAmount : 0,
      isNos: p.isNosActive && !frozen,
      speedKmh: p.speedKmh,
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
