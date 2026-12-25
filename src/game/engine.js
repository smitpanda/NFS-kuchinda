import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildTrack } from './track.js';
import { buildSportsCar } from './car.js';
import { VEHICLES, getVehicleById } from './vehicles.js';
import { CarPhysics } from './physics.js';
import { RacingAudio } from './audio.js';
import { createGlowSprite, createSmokeSprite } from './textures.js';

const CAMERA_MODES = ['CHASE', 'FAR', 'HOOD'];

export class GameEngine {
  constructor(container, onHudUpdate) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.disposed = false;
    this.rafId = null;
    this.timeOfDay = 'dusk';
    this.cameraModeIndex = 0;
    this.garageOpen = true; // Opens on sleek start showcase camera!
    this.garageAngle = 0.62;
    this.currentVehicle = VEHICLES[0];
    this.currentPaint = this.currentVehicle.defaultColor;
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
    this.fog = new THREE.FogExp2(0x0b1020, 0.0017);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x080c18);

    this.skyMat = this._createSkyDome();

    // ---------------- PROCEDURAL PMREM REFLECTION STUDIO ----------------
    // Gives clearcoat metallic car paint, chrome rims & glass crisp dusk/day reflections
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
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const bloomScale = this.isMobile ? 0.5 : 1.0;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(container.clientWidth * bloomScale)),
        Math.max(1, Math.floor(container.clientHeight * bloomScale))
      ),
      0.34, // Conservative strength so road/sky stay sharp
      0.42, // Soft tight glow radius
      0.92  // High threshold: ONLY headlights, taillights, chevrons, lamps, NOS
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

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
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Subtle warm horizon rim fill for dusk silhouette pop
    this.rimLight = new THREE.DirectionalLight(0xff8c42, 0.45);
    this.rimLight.position.set(-140, 28, -180);
    this.scene.add(this.rimLight);

    // ---------------- TRACK, CAR, PHYSICS, AUDIO ----------------
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.track = buildTrack(maxAniso);
    this.scene.add(this.track.group);

    this.car = buildSportsCar(this.currentVehicle, this.currentPaint);
    this.scene.add(this.car.root);

    this.physics = new CarPhysics(this.track);
    this.physics.setVehicleProfile(this.currentVehicle);
    this.audio = new RacingAudio();

    // ---------------- PARTICLES & PERSISTENT SKID MARKS ----------------
    this._initParticles();
    this._initSkidMarks();

    // Place camera cleanly behind car immediately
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

    // Send initial minimap geometry to HUD
    this.hudTimer = 0;
    this.onHudUpdate?.({
      minimapPoints: this.track.minimapPoints,
      speedKmh: 0,
      gear: 1,
      rpmNorm: 0.16,
      nos: 1,
      sector: 'SHRI ANNAPURNA STRAIGHT',
      lap: 1,
      currentLapMs: 0,
      bestLapMs: null,
      carMapPos: this.track.worldToMinimap(this.physics.visualPos.x, this.physics.visualPos.z),
      carHeading: this.physics.heading,
      timeOfDay: this.timeOfDay,
      cameraMode: CAMERA_MODES[this.cameraModeIndex],
      isDrifting: false,
      isNosActive: false,
      vehicleId: this.currentVehicle.id,
      paintColor: this.currentPaint,
    });

    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  _rebuildEnvMap(mode) {
    const isDay = mode === 'day';
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isDay ? 0x8bb6da : 0x0b1224);

    // Overhead studio light strip (creates razor-sharp hood/roof clearcoat reflection lines!)
    const stripGeo = new THREE.PlaneGeometry(18, 2.2);
    const stripMat = new THREE.MeshBasicMaterial({
      color: isDay ? 0xffffff : 0xdbeeff,
      side: THREE.DoubleSide,
    });
    const topStrip1 = new THREE.Mesh(stripGeo, stripMat);
    topStrip1.position.set(0, 8, 2);
    topStrip1.rotation.x = Math.PI / 2;
    envScene.add(topStrip1);

    // Horizon sunset / warm sodium streetlamp rim reflection
    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 5),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xfff3d1 : 0xff7b2e, side: THREE.DoubleSide })
    );
    warmPanel.position.set(-10, 1.5, -10);
    warmPanel.lookAt(0, 0, 0);
    envScene.add(warmPanel);

    // Cyan neon gantry reflection strip
    const cyanPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 2.4),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xc2e6ff : 0x00e5ff, side: THREE.DoubleSide })
    );
    cyanPanel.position.set(10, 2.5, -8);
    cyanPanel.lookAt(0, 0, 0);
    envScene.add(cyanPanel);

    // Soft side fill reflection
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

  selectVehicle(vehicleId, paintOverride = null) {
    const v = getVehicleById(vehicleId);
    this.currentVehicle = v;
    this.currentPaint = paintOverride || v.defaultColor;

    // Swap sculpted 3D car cleanly while preserving exact track position & momentum
    const pos = this.physics.visualPos.clone();
    const quat = this.physics.orientation.clone();
    this.scene.remove(this.car.root);
    this.car = buildSportsCar(v, this.currentPaint);
    this.car.root.position.copy(pos);
    this.car.root.quaternion.copy(quat);
    this.scene.add(this.car.root);

    this.physics.setVehicleProfile(v);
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

  setGarageOpen(open) {
    this.garageOpen = open;
    if (!open) {
      this._snapCamera();
    }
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
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1250, 32, 20), mat);
    this.scene.add(dome);
    return mat;
  }

  _initParticles() {
    this.smokeTex = createSmokeSprite();
    this.sparkTex = createGlowSprite();

    // Smoke pool
    this.smokePool = [];
    for (let i = 0; i < 64; i++) {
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
      this.smokePool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
    }
    this.smokeCursor = 0;
    this.smokeSpawnTimer = 0;

    // Spark pool (barrier slide sparks)
    this.sparkPool = [];
    for (let i = 0; i < 48; i++) {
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
      this.sparkPool.push({
        sprite: sp,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.35,
      });
    }
    this.sparkCursor = 0;
  }

  _initSkidMarks() {
    // Persistent dark rubber skid segments on asphalt using pooled instanced quads
    this.maxSkids = 700;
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
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, zeroM);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidMesh);
    this.skidTimer = 0;
    this.skidDummy = new THREE.Object3D();
  }

  _spawnSmoke(pos, intensity) {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    p.life = 0;
    p.maxLife = 0.55 + Math.random() * 0.4;
    p.sprite.position.copy(pos);
    p.sprite.scale.set(0.65, 0.65, 1);
    p.sprite.material.opacity = 0.34 * intensity;
    p.sprite.visible = true;
    p.vel.set((Math.random() - 0.5) * 1.4, 1.0 + Math.random() * 0.9, (Math.random() - 0.5) * 1.4);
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

    // Sleek hero 3/4 showcase orbit camera while Car Selector / Garage is open
    if (this.garageOpen) {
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

    // Dynamic Asphalt 8 FOV pull-back for blazing speed feel
    const baseFov = mode === 'HOOD' ? 66 : mode === 'FAR' ? 60 : 58;
    const targetFov = baseFov + speedFrac * 16.5 + (p.isNosActive ? 9.5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.2 * dt));
    this.camera.updateProjectionMatrix();

    // Micro shake on NOS, very high speed, or guardrail scrape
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
    const lookAheadOffset = p.yawRate * 1.4; // Subtle look-ahead into turns!

    // Drift tail offset swings camera smoothly outside drift arc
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

    const posLerp = 1 - Math.exp(-9.0 * dt);
    const lookLerp = 1 - Math.exp(-13.5 * dt);
    this.camPos.lerp(desiredPos, posLerp);
    this.camLook.lerp(desiredLook, lookLerp);

    // Subtle body-roll tilt on hard drifts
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
      const sz = 0.65 + frac * 2.5;
      p.sprite.scale.set(sz, sz, 1);
      p.sprite.material.opacity = (1 - frac) * 0.34;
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

  toggleTimeOfDay() {
    this.timeOfDay = this.timeOfDay === 'dusk' ? 'day' : 'dusk';
    const isDay = this.timeOfDay === 'day';
    this.track.setTimeOfDay(this.timeOfDay);
    this._rebuildEnvMap(this.timeOfDay);

    if (isDay) {
      this.skyMat.uniforms.topColor.value.setHex(0x1f6fb2);
      this.skyMat.uniforms.midColor.value.setHex(0x63a4d8);
      this.skyMat.uniforms.horizonColor.value.setHex(0xcbdbe8);
      this.skyMat.uniforms.sunColor.value.setHex(0xfff1c9);
      this.fog.color.setHex(0xb8ccd9);
      this.fog.density = 0.00095;
      this.scene.background.setHex(0x88b4d8);
      this.hemiLight.color.setHex(0xe8f3ff);
      this.hemiLight.groundColor.setHex(0x3a3f38);
      this.hemiLight.intensity = 1.25;
      this.dirLight.color.setHex(0xfff5e0);
      this.dirLight.intensity = 2.4;
      this.rimLight.intensity = 0.2;
      this.renderer.toneMappingExposure = 1.02;
      this.bloomPass.strength = 0.16;
    } else {
      this.skyMat.uniforms.topColor.value.setHex(0x050814);
      this.skyMat.uniforms.midColor.value.setHex(0x101c36);
      this.skyMat.uniforms.horizonColor.value.setHex(0x2d243b);
      this.skyMat.uniforms.sunColor.value.setHex(0xff6b35);
      this.fog.color.setHex(0x0b1020);
      this.fog.density = 0.0017;
      this.scene.background.setHex(0x080c18);
      this.hemiLight.color.setHex(0x49689a);
      this.hemiLight.groundColor.setHex(0x1a1c24);
      this.hemiLight.intensity = 0.9;
      this.dirLight.color.setHex(0x9fc2ff);
      this.dirLight.intensity = 1.5;
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.08;
      this.bloomPass.strength = 0.34;
    }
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
    this.physics.resetToStart();
    this._snapCamera();
  }

  setTouchInput(key, active) {
    this.audio.unlock();
    this.input[key] = active;
  }

  handleKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.garageOpen && ['KeyW', 'ArrowUp', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      this.garageOpen = false;
      this.onHudUpdate?.({ garageOpen: false });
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
        if (!e.repeat) {
          const res = this.cycleVehicle(1);
          this.onHudUpdate?.({ vehicleId: res.vehicle.id, paintColor: res.paintColor });
        }
        break;
      case 'BracketLeft':
        if (!e.repeat) {
          const res = this.cycleVehicle(-1);
          this.onHudUpdate?.({ vehicleId: res.vehicle.id, paintColor: res.paintColor });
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

  _loop(now) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this._loop(t));

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // Step physics
    this.physics.step(dt, this.input);
    const p = this.physics;

    // Sync car mesh
    this.car.root.position.copy(p.visualPos);
    this.car.root.quaternion.copy(p.orientation);
    this.car.updateVisuals({
      speed: p.forwardSpeed,
      steerAngle: p.steerAngle,
      isBraking: p.isBraking,
      isNos: p.isNosActive,
      pitch: p.pitch,
      roll: p.roll,
      dt,
      isDay: this.timeOfDay === 'day',
    });

    // Guardrail impact feedback (sparks + camera shake + audio thud)
    if (p.lastImpact) {
      this._spawnSparks(p.lastImpact.pos, p.lastImpact.normal, 12);
      this.shakeAmount = Math.max(this.shakeAmount, 0.35 * p.lastImpact.strength);
      this.audio.playImpact(p.lastImpact.strength);
    }

    // Tire smoke, drift distance & persistent asphalt skid marks during drift
    if (p.driftAmount > 0.22 && p.speedKmh > 30) {
      this.driftMeters += p.speedMs * dt;
      this.smokeSpawnTimer += dt;
      const smokeInterval = this.isMobile ? 0.055 : 0.032;
      if (this.smokeSpawnTimer > smokeInterval) {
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

    // Directional shadow frustum follows the car smoothly
    const isDay = this.timeOfDay === 'day';
    this.dirLight.position.set(
      p.visualPos.x + (isDay ? 75 : 55),
      p.visualPos.y + (isDay ? 110 : 88),
      p.visualPos.z + (isDay ? 50 : -45)
    );
    this.dirLight.target.position.copy(p.visualPos);

    // Animate water & particles
    this.track.update(dt);
    this._updateParticles(dt);

    // Update chase camera
    this._updateCamera(dt);

    // Update procedural audio engine
    this.audio.update({
      rpmNorm: p.rpmNorm,
      gear: p.gear,
      throttle: this.input.throttle ? 1 : 0,
      driftAmount: p.driftAmount,
      isNos: p.isNosActive,
      speedKmh: p.speedKmh,
    });

    // Render via ACES + conservative UnrealBloomPass
    this.composer.render();

    // Throttled HUD state emission (~25 Hz)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.04) {
      this.hudTimer = 0;
      this.onHudUpdate?.({
        speedKmh: Math.round(p.speedKmh),
        gear: p.gear,
        rpmNorm: p.rpmNorm,
        nos: p.nos,
        sector: p.trackSample ? p.trackSample.sector : 'SHRI ANNAPURNA STRAIGHT',
        lap: p.lap,
        currentLapMs: p.currentLapMs,
        bestLapMs: p.bestLapMs,
        carMapPos: this.track.worldToMinimap(p.visualPos.x, p.visualPos.z),
        carHeading: p.heading,
        timeOfDay: this.timeOfDay,
        cameraMode: CAMERA_MODES[this.cameraModeIndex],
        isDrifting: p.driftAmount > 0.25,
        driftMeters: Math.round(this.driftMeters),
        isNosActive: p.isNosActive,
        muted: this.audio.muted,
        vehicleId: this.currentVehicle.id,
        paintColor: this.currentPaint,
        garageOpen: this.garageOpen,
      });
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
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
