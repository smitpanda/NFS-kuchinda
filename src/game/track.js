import * as THREE from 'three';
import {
  createAsphaltNormalMap,
  createAsphaltTextures,
  createBannerTexture,
  createBuildingFacadeTexture,
  createChevronTexture,
  createCurbNormalMap,
  createCurbTexture,
  createGodRayTexture,
  createGroundTexture,
  createGuardrailTexture,
  createStartLineTexture,
} from './textures.js';

export const ROAD_WIDTH = 18.0; // 4 wide lanes @ 4.5m each
export const HALF_ROAD = ROAD_WIDTH * 0.5;
export const GUARDRAIL_OFFSET = HALF_ROAD + 1.05;
const SAMPLES = 720;

export const TRACKS = [
  {
    id: 'kuchinda-town',
    name: 'Kuchinda Town & Shri Annapurna',
    shortName: 'KUCHINDA TOWN',
    subtitle: 'Pancha Mukhi Chawk · Mandir Chawk · DHA · Jail',
    lengthLabel: '2.9 KM',
    accent: '#00e5ff',
    mood: 'town',
    fogDensity: 0.0016,
    points: [
      new THREE.Vector3(0, 0.0, 20),
      new THREE.Vector3(0, 0.0, -90),
      new THREE.Vector3(0, 0.0, -210),
      new THREE.Vector3(18, 0.4, -318),
      new THREE.Vector3(98, 1.4, -412),
      new THREE.Vector3(215, 2.4, -445),
      new THREE.Vector3(345, 2.8, -398),
      new THREE.Vector3(468, 3.8, -438),
      new THREE.Vector3(580, 6.2, -412),
      new THREE.Vector3(662, 8.1, -335),
      new THREE.Vector3(685, 8.6, -235),
      new THREE.Vector3(685, 8.6, -110),
      new THREE.Vector3(685, 8.6, 15),
      new THREE.Vector3(685, 8.6, 135),
      new THREE.Vector3(668, 7.0, 248),
      new THREE.Vector3(605, 4.4, 342),
      new THREE.Vector3(498, 3.2, 368),
      new THREE.Vector3(412, 4.6, 286),
      new THREE.Vector3(315, 6.0, 260),
      new THREE.Vector3(236, 4.6, 358),
      new THREE.Vector3(148, 2.0, 430),
      new THREE.Vector3(52, 0.4, 392),
      new THREE.Vector3(8, 0.0, 305),
      new THREE.Vector3(0, 0.0, 195),
      new THREE.Vector3(0, 0.0, 105),
    ],
    sectors: [
      { start: 0.0, end: 0.14, name: 'SHRI ANNAPURNA STRAIGHT' },
      { start: 0.14, end: 0.25, name: 'PANCHA MUKHI CHAWK' },
      { start: 0.25, end: 0.37, name: 'MANDIR CHAWK · BUS STOP' },
      { start: 0.37, end: 0.54, name: 'KHARLA RIVER BRIDGE' },
      { start: 0.54, end: 0.67, name: 'KUCHINDA DHA' },
      { start: 0.67, end: 0.80, name: 'KUCHINDA JAIL' },
      { start: 0.80, end: 0.97, name: 'BIJU EXPRESSWAY' },
      { start: 0.97, end: 1.01, name: 'SHRI ANNAPURNA STRAIGHT' },
    ],
    landmarks: [
      { t: 0.17, title: 'PANCHA MUKHI CHAWK', subtitle: 'KUCHINDA TOWN CENTER', color: '#ff8c1a' },
      { t: 0.30, title: 'MANDIR CHAWK', subtitle: 'MAIN MARKET SWEEPERS', color: '#facc15' },
      { t: 0.58, title: 'KUCHINDA DHA', subtitle: 'FOREST APPROACH ZONE', color: '#22c55e' },
      { t: 0.72, title: 'KUCHINDA JAIL', subtitle: 'HAIRPIN EXIT SECTOR', color: '#ff2e4c' },
    ],
    water: { x: 685, y: -1.2, z: -55, w: 520, d: 320 },
    pylons: [{ x: 685, y: 8.6, z: -165 }, { x: 685, y: 8.6, z: 45 }],
    busStopT: 0.24,
    cityRanges: [[0, 0.36], [0.90, 1.0]],
    forestRanges: [[0.54, 0.84]],
    bridgeRanges: [[0.38, 0.53]],
    dualLampRanges: [[0.0, 0.14], [0.39, 0.52], [0.80, 1.0]],
  },
  {
    id: 'kharla-bridge',
    name: 'Kharla River Bridge',
    shortName: 'KHARLA BRIDGE',
    subtitle: 'Elevated cable-stayed river crossing',
    lengthLabel: '2.3 KM',
    accent: '#38bdf8',
    mood: 'bridge',
    fogDensity: 0.00145,
    points: [
      new THREE.Vector3(0, 9.2, 160),
      new THREE.Vector3(0, 9.2, 20),
      new THREE.Vector3(0, 9.2, -130),
      new THREE.Vector3(0, 9.2, -280),
      new THREE.Vector3(24, 7.6, -405),
      new THREE.Vector3(120, 4.0, -490),
      new THREE.Vector3(260, 2.5, -505),
      new THREE.Vector3(385, 3.0, -420),
      new THREE.Vector3(440, 4.2, -270),
      new THREE.Vector3(445, 5.5, -90),
      new THREE.Vector3(435, 6.2, 95),
      new THREE.Vector3(385, 4.5, 255),
      new THREE.Vector3(270, 3.0, 345),
      new THREE.Vector3(130, 3.6, 338),
      new THREE.Vector3(32, 6.5, 275),
    ],
    sectors: [
      { start: 0.0, end: 0.24, name: 'KHARLA BRIDGE MAIN SPAN' },
      { start: 0.24, end: 0.45, name: 'NORTH RIVERBANK SWEEPER' },
      { start: 0.45, end: 0.72, name: 'WATERFRONT BOULEVARD' },
      { start: 0.72, end: 0.96, name: 'BRIDGE APPROACH RAMP' },
      { start: 0.96, end: 1.01, name: 'KHARLA BRIDGE MAIN SPAN' },
    ],
    landmarks: [
      { t: 0.14, title: 'KHARLA RIVER', subtitle: 'NORTH TOWER SPAN', color: '#00e5ff' },
      { t: 0.56, title: 'RIVERFRONT RUN', subtitle: 'HIGH-SPEED SWEEPER', color: '#38bdf8' },
    ],
    water: { x: 0, y: -1.4, z: -60, w: 620, d: 680 },
    pylons: [
      { x: 0, y: 9.2, z: 40 },
      { x: 0, y: 9.2, z: -135 },
      { x: 0, y: 9.2, z: -265 },
    ],
    cityRanges: [[0.45, 0.72]],
    forestRanges: [[0.24, 0.44]],
    bridgeRanges: [[0.0, 0.24], [0.90, 1.0]],
    dualLampRanges: [[0.0, 1.0]],
  },
  {
    id: 'forest-hairpins',
    name: 'Kuchinda Forest Hairpins',
    shortName: 'FOREST',
    subtitle: 'Misty sal forest drift switchbacks',
    lengthLabel: '2.5 KM',
    accent: '#22c55e',
    mood: 'forest',
    fogDensity: 0.0024,
    points: [
      new THREE.Vector3(0, 0.0, 60),
      new THREE.Vector3(0, 0.0, -90),
      new THREE.Vector3(0, 1.5, -240),
      new THREE.Vector3(65, 4.0, -355),
      new THREE.Vector3(190, 6.2, -370),
      new THREE.Vector3(245, 7.5, -250),
      new THREE.Vector3(205, 8.8, -110),
      new THREE.Vector3(295, 10.0, 0),
      new THREE.Vector3(435, 9.2, 20),
      new THREE.Vector3(495, 6.5, -105),
      new THREE.Vector3(480, 3.8, -265),
      new THREE.Vector3(560, 2.0, -355),
      new THREE.Vector3(655, 2.2, -255),
      new THREE.Vector3(665, 3.2, -90),
      new THREE.Vector3(650, 4.0, 95),
      new THREE.Vector3(560, 2.6, 225),
      new THREE.Vector3(410, 1.4, 245),
      new THREE.Vector3(250, 0.6, 225),
      new THREE.Vector3(105, 0.2, 200),
      new THREE.Vector3(18, 0.0, 150),
    ],
    sectors: [
      { start: 0.0, end: 0.16, name: 'TIMBER GATE STRAIGHT' },
      { start: 0.16, end: 0.42, name: 'UPPER SAL SWITCHBACKS' },
      { start: 0.42, end: 0.66, name: 'SHADOW CANOPY HAIRPINS' },
      { start: 0.66, end: 0.88, name: 'OLD MILL S-BENDS' },
      { start: 0.88, end: 1.01, name: 'TIMBER GATE STRAIGHT' },
    ],
    landmarks: [
      { t: 0.28, title: 'SAL CANOPY PASS', subtitle: 'DRIFT ZONE ALPHA', color: '#22c55e' },
      { t: 0.62, title: 'FOREST HAIRPINS', subtitle: 'HARD DRIFT ZONE', color: '#ff8c1a' },
    ],
    water: null,
    pylons: [],
    cityRanges: [],
    forestRanges: [[0.0, 1.0]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 0.12], [0.90, 1.0]],
  },
  {
    id: 'biju-expressway',
    name: 'Biju Expressway Run',
    shortName: 'EXPRESSWAY',
    subtitle: 'Twin high-speed 300+ KM/H straights',
    lengthLabel: '2.7 KM',
    accent: '#ff8c1a',
    mood: 'expressway',
    fogDensity: 0.0014,
    points: [
      new THREE.Vector3(0, 0.0, 180),
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0, 0.0, -190),
      new THREE.Vector3(0, 0.0, -370),
      new THREE.Vector3(0, 0.0, -530),
      new THREE.Vector3(45, 1.2, -665),
      new THREE.Vector3(175, 2.0, -720),
      new THREE.Vector3(310, 1.2, -665),
      new THREE.Vector3(360, 0.0, -520),
      new THREE.Vector3(360, 0.0, -330),
      new THREE.Vector3(360, 0.0, -130),
      new THREE.Vector3(360, 0.0, 70),
      new THREE.Vector3(360, 0.0, 230),
      new THREE.Vector3(305, 1.2, 360),
      new THREE.Vector3(180, 2.0, 408),
      new THREE.Vector3(55, 1.0, 355),
    ],
    sectors: [
      { start: 0.0, end: 0.25, name: 'BIJU DRAG STRAIGHT NORTH' },
      { start: 0.25, end: 0.44, name: 'HIGH-BANKED NORTH BOWL' },
      { start: 0.44, end: 0.72, name: 'EXPRESSWAY RETURN PULL' },
      { start: 0.72, end: 0.94, name: 'SOUTH APEX SWEEPER' },
      { start: 0.94, end: 1.01, name: 'BIJU DRAG STRAIGHT NORTH' },
    ],
    landmarks: [
      { t: 0.12, title: 'BIJU EXPRESSWAY', subtitle: 'TOP SPEED ZONE · 300+ KM/H', color: '#ff8c1a' },
      { t: 0.56, title: 'OVERDRIVE STRAIGHT', subtitle: 'FULL NOS RECOMMENDED', color: '#00e5ff' },
    ],
    water: null,
    pylons: [],
    cityRanges: [[0.0, 0.22], [0.46, 0.68]],
    forestRanges: [[0.24, 0.44], [0.70, 0.92]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 1.0]],
  },
  {
    id: 'badrama-ghati',
    name: 'Badrama Ghati',
    shortName: 'BADRAMA GHATI',
    subtitle: 'Dramatic mountain climb & dusk switchbacks',
    lengthLabel: '2.9 KM',
    accent: '#ff3b5c',
    mood: 'ghati',
    fogDensity: 0.00165,
    points: [
      new THREE.Vector3(0, 0.0, 40),
      new THREE.Vector3(0, 0.8, -110),
      new THREE.Vector3(12, 4.5, -260),
      new THREE.Vector3(90, 10.5, -385),
      new THREE.Vector3(235, 17.5, -420),
      new THREE.Vector3(365, 23.0, -340),
      new THREE.Vector3(415, 27.5, -195),
      new THREE.Vector3(535, 31.0, -145),
      new THREE.Vector3(655, 32.5, -235),
      new THREE.Vector3(735, 29.0, -365),
      new THREE.Vector3(840, 23.0, -330),
      new THREE.Vector3(865, 16.0, -165),
      new THREE.Vector3(800, 10.0, -5),
      new THREE.Vector3(730, 5.5, 155),
      new THREE.Vector3(605, 3.0, 255),
      new THREE.Vector3(445, 5.5, 215),
      new THREE.Vector3(295, 4.0, 265),
      new THREE.Vector3(145, 1.8, 290),
      new THREE.Vector3(38, 0.5, 200),
    ],
    sectors: [
      { start: 0.0, end: 0.16, name: 'GHATI BASE STRAIGHT' },
      { start: 0.16, end: 0.34, name: 'SUNSET RIDGE CLIMB' },
      { start: 0.34, end: 0.52, name: 'BADRAMA SUMMIT CREST' },
      { start: 0.52, end: 0.72, name: 'EAGLE DROP SWITCHBACKS' },
      { start: 0.72, end: 0.90, name: 'VALLEY S-BENDS' },
      { start: 0.90, end: 1.01, name: 'GHATI BASE STRAIGHT' },
    ],
    landmarks: [
      { t: 0.25, title: 'BADRAMA GHATI', subtitle: 'STEEP CLIMB · ELEVATION +32M', color: '#ff3b5c' },
      { t: 0.44, title: 'SUMMIT CREST', subtitle: 'OVERLOOK POINT · 32.5M', color: '#facc15' },
      { t: 0.65, title: 'EAGLE DROP', subtitle: 'DOWNHILL DRIFT ZONE', color: '#ff8c1a' },
    ],
    water: null,
    pylons: [],
    cityRanges: [],
    forestRanges: [[0.08, 0.94]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 0.16], [0.38, 0.48], [0.88, 1.0]],
  },
];

export function getTrackById(id) {
  return TRACKS.find((tr) => tr.id === id) || TRACKS[0];
}

function getSectorName(trackDef, t) {
  const u = ((t % 1) + 1) % 1;
  for (const s of trackDef.sectors) {
    if (u >= s.start && u < s.end) return s.name;
  }
  return trackDef.sectors[0].name;
}

function inRanges(t, ranges) {
  if (!ranges) return false;
  for (const [a, b] of ranges) {
    if (t >= a && t <= b) return true;
  }
  return false;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds any of the 5 closed-loop 4-lane circuits with spline frames, elevation,
 * banking, curbs, guardrails, streetlamps, chevrons, landmarks, buildings, and forest.
 */
export function buildTrack(trackIdOrAniso = 'kuchinda-town', maybeAniso = 8) {
  const trackId = typeof trackIdOrAniso === 'string' ? trackIdOrAniso : 'kuchinda-town';
  const maxAnisotropy = typeof trackIdOrAniso === 'number' ? trackIdOrAniso : maybeAniso;
  const trackDef = getTrackById(trackId);

  const curve = new THREE.CatmullRomCurve3(trackDef.points, true, 'catmullrom', 0.48);
  const totalLength = curve.getLength();

  const rawPts = [];
  const rawTans = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = i / SAMPLES;
    rawPts.push(curve.getPointAt(t));
    rawTans.push(curve.getTangentAt(t).normalize());
  }

  const worldUp = new THREE.Vector3(0, 1, 0);
  const frames = [];
  const rawCurvatures = new Float32Array(SAMPLES);

  for (let i = 0; i < SAMPLES; i++) {
    const prev = rawTans[(i - 2 + SAMPLES) % SAMPLES];
    const next = rawTans[(i + 2) % SAMPLES];
    const tan = rawTans[i];
    const dTan = new THREE.Vector3().subVectors(next, prev);
    const rightFlat = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    rawCurvatures[i] = dTan.dot(rightFlat) / (4 * (totalLength / SAMPLES));
  }

  const bankAngles = new Float32Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    let sum = 0;
    const win = 5;
    for (let k = -win; k <= win; k++) {
      sum += rawCurvatures[(i + k + SAMPLES) % SAMPLES];
    }
    const avgCurv = sum / (win * 2 + 1);
    const t = i / SAMPLES;
    const isBridge = inRanges(t, trackDef.bridgeRanges);
    bankAngles[i] = isBridge ? 0 : THREE.MathUtils.clamp(avgCurv * 15.0, -0.14, 0.14);
  }

  for (let i = 0; i < SAMPLES; i++) {
    const pos = rawPts[i];
    const tan = rawTans[i];
    const rightBase = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const upBase = new THREE.Vector3().crossVectors(rightBase, tan).normalize();
    const bank = bankAngles[i];
    const rotQ = new THREE.Quaternion().setFromAxisAngle(tan, bank);
    const right = rightBase.clone().applyQuaternion(rotQ).normalize();
    const up = upBase.clone().applyQuaternion(rotQ).normalize();

    frames.push({
      t: i / SAMPLES,
      s: (i / SAMPLES) * totalLength,
      pos,
      tan,
      right,
      up,
      curvature: rawCurvatures[i],
      bank,
    });
  }

  const group = new THREE.Group();
  const nightEmissives = [];
  const godRayMats = [];
  let waterShaderMat = null;

  // ---------------- 1. ROAD SURFACE (Normal + Roughness + Relief) ----------------
  const asphaltTex = createAsphaltTextures(maxAnisotropy);
  const asphaltNormal = createAsphaltNormalMap(maxAnisotropy);
  const vRepeat = totalLength / 18.0;
  asphaltTex.map.repeat.set(1, vRepeat);
  asphaltTex.roughnessMap.repeat.set(1, vRepeat);
  asphaltTex.bumpMap.repeat.set(1, vRepeat);
  asphaltNormal.repeat.set(1, vRepeat);

  const roadPos = [];
  const roadNorm = [];
  const roadUv = [];
  const roadIdx = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const v = i / SAMPLES;
    const leftEdge = f.pos.clone().addScaledVector(f.right, -HALF_ROAD);
    const rightEdge = f.pos.clone().addScaledVector(f.right, HALF_ROAD);

    roadPos.push(leftEdge.x, leftEdge.y, leftEdge.z, rightEdge.x, rightEdge.y, rightEdge.z);
    roadNorm.push(f.up.x, f.up.y, f.up.z, f.up.x, f.up.y, f.up.z);
    roadUv.push(0, v, 1, v);

    if (i < SAMPLES) {
      const a = i * 2;
      roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    normalMap: asphaltNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.86,
    metalness: 0.14,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // ---------------- 2. SHOULDERS, EMBANKMENTS & RUMBLE CURBS ----------------
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.92, metalness: 0.08 });
  group.add(
    new THREE.Mesh(buildRibbonGeometry(frames, -HALF_ROAD - 1.7, -HALF_ROAD, -0.02, 0.0), shoulderMat),
    new THREE.Mesh(buildRibbonGeometry(frames, HALF_ROAD, HALF_ROAD + 1.7, 0.0, -0.02), shoulderMat)
  );

  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x232830,
    roughness: 0.95,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  group.add(
    new THREE.Mesh(buildSkirtGeometry(frames, -HALF_ROAD - 1.65, -3.0), skirtMat),
    new THREE.Mesh(buildSkirtGeometry(frames, HALF_ROAD + 1.65, -3.0), skirtMat)
  );

  const curbTex = createCurbTexture(maxAnisotropy);
  const curbNormal = createCurbNormalMap(maxAnisotropy);
  curbTex.repeat.set(1, totalLength / 7.5);
  curbNormal.repeat.set(1, totalLength / 7.5);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    normalMap: curbNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.68,
    metalness: 0.08,
  });
  group.add(
    new THREE.Mesh(buildRibbonGeometry(frames, -HALF_ROAD - 0.82, -HALF_ROAD - 0.02, 0.08, 0.015), curbMat),
    new THREE.Mesh(buildRibbonGeometry(frames, HALF_ROAD + 0.02, HALF_ROAD + 0.82, 0.015, 0.08), curbMat)
  );

  // ---------------- 3. GALVANIZED STEEL GUARDRAILS + POSTS ----------------
  const railTex = createGuardrailTexture(maxAnisotropy);
  railTex.repeat.set(totalLength / 6.0, 1);
  const railMat = new THREE.MeshStandardMaterial({
    map: railTex,
    roughness: 0.36,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  group.add(
    new THREE.Mesh(buildVerticalStrip(frames, -GUARDRAIL_OFFSET, 0.28, 0.86), railMat),
    new THREE.Mesh(buildVerticalStrip(frames, GUARDRAIL_OFFSET, 0.28, 0.86), railMat)
  );

  const postStep = 4;
  const postCount = Math.floor(SAMPLES / postStep) * 2;
  const postGeo = new THREE.BoxGeometry(0.14, 0.92, 0.14);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.5, metalness: 0.7 });
  const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < SAMPLES; i += postStep) {
    const f = frames[i];
    const yaw = Math.atan2(f.tan.x, f.tan.z);
    for (const side of [-1, 1]) {
      const p = f.pos.clone().addScaledVector(f.right, side * (GUARDRAIL_OFFSET + 0.08)).addScaledVector(f.up, 0.42);
      dummy.position.copy(p);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  // ---------------- 4. START / FINISH LINE, GRID & LANDMARK ARCHES ----------------
  const startFrame = frames[0];
  const startLineTex = createStartLineTexture(maxAnisotropy);
  const startDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH, 7.2),
    new THREE.MeshStandardMaterial({
      map: startLineTex,
      transparent: true,
      roughness: 0.55,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  startDecal.position.copy(startFrame.pos).addScaledVector(startFrame.up, 0.03);
  startDecal.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(startFrame.right, startFrame.tan, startFrame.up)
  );
  group.add(startDecal);

  // Grid boxes behind start line for 4-car pack
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 });
  for (let g = 0; g < 4; g++) {
    const gf = frames[(SAMPLES - 3 - g * 3) % SAMPLES];
    const laneOffset = g % 2 === 0 ? -3.4 : 3.4;
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.35), gridMat);
    bar.position.copy(gf.pos).addScaledVector(gf.right, laneOffset).addScaledVector(gf.up, 0.03);
    bar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gf.right, gf.tan, gf.up));
    group.add(bar);
  }

  // Grand Start / Finish Gantry
  group.add(
    buildGantry(
      startFrame,
      'NFS: KUCHINDA',
      `${trackDef.shortName} · 3-LAP RACE`,
      trackDef.accent,
      maxAnisotropy,
      nightEmissives
    )
  );

  // Track Landmark Gates (Pancha Mukhi Chawk, Mandir Chawk, Kuchinda DHA, Kuchinda Jail, etc.)
  for (const lm of trackDef.landmarks || []) {
    const f = frames[Math.floor(lm.t * SAMPLES) % SAMPLES];
    group.add(buildGantry(f, lm.title, lm.subtitle, lm.color, maxAnisotropy, nightEmissives, true));
  }

  // ---------------- 5. WATER (Animated Ripples + Underwater Caustics + Fresnel) ----------------
  if (trackDef.water) {
    const wCfg = trackDef.water;
    waterShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x041220) },
        uShallowColor: { value: new THREE.Color(0x0a3854) },
        uSkyColor: { value: new THREE.Color(0x1f355c) },
        uSunColor: { value: new THREE.Color(0xff8c42) },
        uSunDir: { value: new THREE.Vector3(-0.6, 0.18, -0.78).normalize() },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(p.x * 0.09 + uTime * 1.3) * 0.16 + cos(p.y * 0.11 - uTime * 1.1) * 0.14;
          p.z += wave;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float causticPattern(vec2 p, float t) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float minD = 1.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 nb = vec2(float(x), float(y));
              vec2 h = fract(sin(vec2(dot(i + nb, vec2(127.1, 311.7)), dot(i + nb, vec2(269.5, 183.3)))) * 43758.5453);
              vec2 pt = nb + 0.5 + 0.42 * sin(t + 6.2831 * h) - f;
              minD = min(minD, length(pt));
            }
          }
          return pow(smoothstep(0.08, 0.65, minD), 2.4);
        }

        void main() {
          vec2 flow = vWorldPos.xz * 0.065 + vec2(uTime * 0.18, uTime * 0.11);
          float c1 = causticPattern(flow, uTime * 0.85);
          float c2 = causticPattern(flow * 1.45 - vec2(uTime * 0.22, -uTime * 0.12), uTime * 1.05);
          float caustics = clamp((c1 + c2) * 0.55, 0.0, 1.0);

          // Procedural ripple normal
          float nx = cos(vWorldPos.x * 0.26 + uTime * 1.7) * 0.16 + sin(vWorldPos.z * 0.19 - uTime * 1.2) * 0.1;
          float nz = sin(vWorldPos.z * 0.28 + uTime * 1.5) * 0.16;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

          vec3 base = mix(uDeepColor, uShallowColor, caustics * 0.58);
          base += vec3(0.08, 0.42, 0.58) * caustics * 0.48;
          vec3 col = mix(base, uSkyColor, fresnel * 0.72);

          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 64.0);
          col += uSunColor * spec * 1.15;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(wCfg.w, wCfg.d, 48, 36), waterShaderMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(wCfg.x, wCfg.y, wCfg.z);
    group.add(waterMesh);
  }

  if (trackDef.pylons?.length) {
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.55, metalness: 0.25 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 });
    const bridgeLightMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    nightEmissives.push({ mat: bridgeLightMat, dusk: 1.9, day: 0.35 });

    for (const py of trackDef.pylons) {
      const pylonGroup = new THREE.Group();
      pylonGroup.position.set(py.x, py.y, py.z);
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.8, 38, 2.2), pylonMat);
        col.position.set(side * (HALF_ROAD + 2.4), 17, 0);
        pylonGroup.add(col);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 34, 0.32), bridgeLightMat);
        strip.position.set(side * (HALF_ROAD + 1.4), 17, 0);
        pylonGroup.add(strip);
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13, 3.6), pylonMat);
        pier.position.set(side * (HALF_ROAD + 1.8), -6.2, 0);
        pylonGroup.add(pier);

        for (const dz of [-42, -28, -16, 16, 28, 42]) {
          const start = new THREE.Vector3(side * (HALF_ROAD + 2.2), 34, 0);
          const end = new THREE.Vector3(side * (HALF_ROAD + 1.15), 0.8, dz);
          const dir = new THREE.Vector3().subVectors(end, start);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, dir.length(), 5), cableMat);
          cable.position.copy(start).addScaledVector(dir, 0.5);
          cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          pylonGroup.add(cable);
        }
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 6.6, 1.8, 2.2), pylonMat);
      beam.position.set(0, 29, 0);
      pylonGroup.add(beam);
      const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 0.32, 0.45), bridgeLightMat);
      bridgeBar.position.set(0, 28.1, 0);
      pylonGroup.add(bridgeBar);
      group.add(pylonGroup);
    }
  }

  // ---------------- 6. KUCHINDA BUS STOP BAY ----------------
  if (typeof trackDef.busStopT === 'number') {
    const busFrame = frames[Math.floor(SAMPLES * trackDef.busStopT)];
    const busGroup = new THREE.Group();
    busGroup.position.copy(busFrame.pos).addScaledVector(busFrame.right, -(HALF_ROAD + 6.2));
    busGroup.rotation.y = Math.atan2(busFrame.tan.x, busFrame.tan.z);
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 16), shelterMat);
    canopy.position.set(0, 3.8, 0);
    busGroup.add(canopy);
    for (const dz of [-7, 7]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.8, 8), shelterMat);
      leg.position.set(1.8, 1.9, dz);
      busGroup.add(leg);
    }
    const busSignTex = createBannerTexture('KUCHINDA BUS STOP', 'MAIN MARKET BAY', '#ff8c1a', maxAnisotropy);
    const busSignMat = new THREE.MeshStandardMaterial({
      map: busSignTex,
      emissive: 0xff8c1a,
      emissiveMap: busSignTex,
      emissiveIntensity: 0.9,
    });
    nightEmissives.push({ mat: busSignMat, dusk: 0.9, day: 0.18 });
    const busSign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.6, 8.5), busSignMat);
    busSign.position.set(2.4, 4.4, 0);
    busGroup.add(busSign);
    group.add(busGroup);
  }

  // ---------------- 7. STREETLIGHTS ----------------
  const poleStep = 9;
  const lampPoles = [];
  for (let i = 0; i < SAMPLES; i += poleStep) {
    const f = frames[i];
    const dual = inRanges(f.t, trackDef.dualLampRanges);
    const sides = dual ? [-1, 1] : [i % (poleStep * 2) === 0 ? -1 : 1];
    for (const side of sides) {
      lampPoles.push({ f, side });
    }
  }

  const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 8.2, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5, metalness: 0.72 });
  const armGeo = new THREE.BoxGeometry(2.5, 0.12, 0.14);
  const bulbGeo = new THREE.BoxGeometry(1.1, 0.14, 0.36);
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffb347,
    emissiveIntensity: 2.3,
    roughness: 0.1,
  });
  nightEmissives.push({ mat: warmBulbMat, dusk: 2.3, day: 0.1 });

  const polesInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPoles.length);
  const armsInst = new THREE.InstancedMesh(armGeo, poleMat, lampPoles.length);
  const bulbsInst = new THREE.InstancedMesh(bulbGeo, warmBulbMat, lampPoles.length);

  lampPoles.forEach(({ f, side }, idx) => {
    const base = f.pos.clone().addScaledVector(f.right, side * (GUARDRAIL_OFFSET + 0.55));
    const yaw = Math.atan2(f.tan.x, f.tan.z);

    dummy.position.copy(base).add(new THREE.Vector3(0, 4.1, 0));
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.copy(base).add(new THREE.Vector3(0, 8.05, 0)).addScaledVector(f.right, -side * 1.15);
    dummy.updateMatrix();
    armsInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.copy(base).add(new THREE.Vector3(0, 7.95, 0)).addScaledVector(f.right, -side * 1.9);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(idx, dummy.matrix);
  });
  polesInst.instanceMatrix.needsUpdate = true;
  armsInst.instanceMatrix.needsUpdate = true;
  bulbsInst.instanceMatrix.needsUpdate = true;
  group.add(polesInst, armsInst, bulbsInst);

  // ---------------- 8. GLOWING ORANGE CORNER CHEVRONS ----------------
  const chevronTex = createChevronTexture(maxAnisotropy);
  const chevronMat = new THREE.MeshStandardMaterial({
    map: chevronTex,
    emissive: 0xff6b00,
    emissiveMap: chevronTex,
    emissiveIntensity: 1.95,
    roughness: 0.35,
  });
  nightEmissives.push({ mat: chevronMat, dusk: 1.95, day: 0.45 });
  const chevronGeo = new THREE.BoxGeometry(1.65, 1.05, 0.12);

  for (let i = 0; i < SAMPLES; i += 5) {
    const f = frames[i];
    if (Math.abs(f.curvature) > 0.0042) {
      const outerSide = f.curvature > 0 ? -1 : 1;
      const cPos = f.pos.clone().addScaledVector(f.right, outerSide * (GUARDRAIL_OFFSET + 0.95)).add(new THREE.Vector3(0, 1.65, 0));
      const sign = new THREE.Mesh(chevronGeo, chevronMat);
      sign.position.copy(cPos);
      sign.lookAt(f.pos.clone().addScaledVector(f.tan, -18).add(new THREE.Vector3(0, 1.65, 0)));
      if (f.curvature < 0) sign.scale.x = -1;
      group.add(sign);

      const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.6, 5), poleMat);
      cPost.position.copy(cPos).sub(new THREE.Vector3(0, 0.95, 0));
      group.add(cPost);
    }
  }

  // ---------------- 9. TERRAIN, REFINED BUILDINGS & FOREST ----------------
  const groundTex = createGroundTexture(maxAnisotropy);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.04 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3800, 3800), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(320, -2.2, -100);
  ground.receiveShadow = true;
  group.add(ground);

  const rand = seededRand(202612 + trackDef.id.length * 131);
  const facadeMats = [1, 2, 3].map((s) => {
    const tex = createBuildingFacadeTexture(s, maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      emissive: 0xffffff,
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: 0.72,
      roughness: 0.72,
      metalness: 0.15,
    });
    nightEmissives.push({ mat, dusk: 0.72, day: 0.08 });
    return mat;
  });

  const roofMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  for (let i = 0; i < SAMPLES; i += 7) {
    const f = frames[i];
    if (!inRanges(f.t, trackDef.cityRanges)) continue;
    for (const side of [-1, 1]) {
      if (trackDef.busStopT && side === -1 && Math.abs(f.t - trackDef.busStopT) < 0.025) continue;
      if (rand() < 0.24) continue;
      const bp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 16 + rand() * 14));
      if (isTooCloseToTrack(bp, frames, HALF_ROAD + 10, i)) continue;
      const w = 10 + rand() * 12;
      const d = 10 + rand() * 14;
      const h = 10 + rand() * 24;
      const mat = facadeMats[Math.floor(rand() * facadeMats.length)];
      const bGroup = new THREE.Group();
      bGroup.position.set(bp.x, bp.y - 1.5, bp.z);
      bGroup.rotation.y = Math.atan2(f.tan.x, f.tan.z);
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mat, mat, roofMat, roofMat, mat, mat]);
      bMesh.position.y = h * 0.5;
      bGroup.add(bMesh);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.85, 0.75, d + 0.85), roofMat);
      cornice.position.y = h + 0.28;
      bGroup.add(cornice);
      if (rand() > 0.35) {
        const pw = w * (0.35 + rand() * 0.25);
        const pd = d * (0.35 + rand() * 0.25);
        const ph = 1.6 + rand() * 2.2;
        const pent = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), roofMat);
        pent.position.set((rand() - 0.5) * (w - pw) * 0.5, h + 0.65 + ph * 0.5, (rand() - 0.5) * (d - pd) * 0.5);
        bGroup.add(pent);
      }
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.28, d + 1.1), roofMat);
      awning.position.y = 3.6;
      bGroup.add(awning);
      // Soft dark AO base strip grounding building onto terrain
      const baseAo = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 4.8, d + 4.8),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })
      );
      baseAo.rotation.x = -Math.PI / 2;
      baseAo.position.y = 0.08;
      bGroup.add(baseAo);
      group.add(bGroup);
    }
  }

  // Trees around forest zones & ghati hillsides
  const treePositions = [];
  for (let i = 0; i < SAMPLES; i += 3) {
    const f = frames[i];
    if (inRanges(f.t, trackDef.bridgeRanges)) continue;
    const dense = inRanges(f.t, trackDef.forestRanges);
    const density = dense ? (trackDef.mood === 'forest' ? 4 : 3) : 1;
    for (let k = 0; k < density; k++) {
      const side = rand() > 0.5 ? 1 : -1;
      const tp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 10 + rand() * 48));
      if (isTooCloseToTrack(tp, frames, HALF_ROAD + 7.5, i)) continue;
      if (trackDef.water) {
        const wc = trackDef.water;
        if (Math.abs(tp.x - wc.x) < wc.w * 0.45 && Math.abs(tp.z - wc.z) < wc.d * 0.45) continue;
      }
      treePositions.push({ x: tp.x, y: Math.max(-2.0, tp.y - 1.2), z: tp.z, s: 0.85 + rand() * 1.25 });
    }
  }

  // Organic multi-part rounded sal/banyan tree canopies (ZERO low-poly Christmas cones!)
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.8, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
  const crownGeo1 = new THREE.IcosahedronGeometry(3.15, 1);
  crownGeo1.scale(1.18, 0.72, 1.12);
  const crownGeo2 = new THREE.IcosahedronGeometry(2.35, 1);
  crownGeo2.scale(1.1, 0.78, 1.05);
  const crownGeo3 = new THREE.IcosahedronGeometry(1.9, 1);
  crownGeo3.scale(1.05, 0.7, 1.15);

  const crownMat = new THREE.MeshPhysicalMaterial({
    color: trackDef.mood === 'forest' ? 0x205432 : 0x244f33,
    emissive: trackDef.mood === 'ghati' ? 0x381d0a : 0x102818,
    emissiveIntensity: 0.25,
    roughness: 0.82,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(trackDef.mood === 'ghati' ? 0xffa652 : 0x62b875),
    flatShading: false,
  });
  nightEmissives.push({ mat: crownMat, dusk: 0.22, day: 0.08 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns1 = new THREE.InstancedMesh(crownGeo1, crownMat, treePositions.length);
  const crowns2 = new THREE.InstancedMesh(crownGeo2, crownMat, treePositions.length);
  const crowns3 = new THREE.InstancedMesh(crownGeo3, crownMat, treePositions.length);

  const leafTints = [new THREE.Color(0x2d6a3e), new THREE.Color(0x1f5531), new THREE.Color(0x3b7843), new THREE.Color(0x285a35)];
  treePositions.forEach((tp, idx) => {
    const yaw = rand() * Math.PI * 2;
    dummy.position.set(tp.x, tp.y + 2.3 * tp.s, tp.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    // Main central canopy cluster
    dummy.position.set(tp.x, tp.y + 5.7 * tp.s, tp.z);
    dummy.rotation.set(0.1, yaw, 0.05);
    dummy.updateMatrix();
    crowns1.setMatrixAt(idx, dummy.matrix);

    // Offset side lobe cluster for organic asymmetric tree silhouette
    dummy.position.set(tp.x + Math.cos(yaw) * 1.65 * tp.s, tp.y + 6.4 * tp.s, tp.z + Math.sin(yaw) * 1.65 * tp.s);
    dummy.rotation.set(-0.08, yaw + 1.2, 0.1);
    dummy.updateMatrix();
    crowns2.setMatrixAt(idx, dummy.matrix);

    // Upper crown tuft cluster
    dummy.position.set(tp.x - Math.cos(yaw) * 1.15 * tp.s, tp.y + 7.25 * tp.s, tp.z - Math.sin(yaw) * 1.15 * tp.s);
    dummy.rotation.set(0.06, yaw + 2.4, -0.06);
    dummy.updateMatrix();
    crowns3.setMatrixAt(idx, dummy.matrix);

    const tint = leafTints[Math.floor(rand() * leafTints.length)];
    crowns1.setColorAt(idx, tint);
    crowns2.setColorAt(idx, tint);
    crowns3.setColorAt(idx, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns1.instanceMatrix.needsUpdate = true;
  crowns2.instanceMatrix.needsUpdate = true;
  crowns3.instanceMatrix.needsUpdate = true;
  if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
  if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
  if (crowns3.instanceColor) crowns3.instanceColor.needsUpdate = true;
  group.add(trunks, crowns1, crowns2, crowns3);

  // Subtle angled God Ray / sunbeam light shafts along Forest Hairpins & Badrama Ghati
  if (trackDef.forestRanges?.length) {
    const rayTex = createGodRayTexture();
    const rayMat = new THREE.MeshBasicMaterial({
      map: rayTex,
      color: trackDef.mood === 'ghati' ? 0xffaa55 : 0xffe0a8,
      transparent: true,
      opacity: trackDef.mood === 'forest' ? 0.095 : 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    godRayMats.push(rayMat);
    const rayGeo = new THREE.PlaneGeometry(14, 42);
    for (let i = 0; i < SAMPLES; i += 44) {
      const f = frames[i];
      if (!inRanges(f.t, trackDef.forestRanges)) continue;
      const shaft = new THREE.Mesh(rayGeo, rayMat);
      shaft.position.copy(f.pos).addScaledVector(f.right, (rand() - 0.5) * 8).add(new THREE.Vector3(0, 17, 0));
      shaft.rotation.set(0.18, Math.atan2(f.tan.x, f.tan.z) + 0.35, -0.46);
      group.add(shaft);
    }
  }

  // ---------------- 10. FAST NEAREST-FRAME QUERY ----------------
  const tempDiff = new THREE.Vector3();
  let lastHint = 0;

  function queryNearest(pos, hintIndex = lastHint) {
    let bestIdx = hintIndex;
    let bestDistSq = Infinity;
    const win = 28;
    for (let k = -win; k <= win; k++) {
      const idx = (hintIndex + k + SAMPLES) % SAMPLES;
      const fp = frames[idx].pos;
      const dSq = (pos.x - fp.x) ** 2 + (pos.z - fp.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 1600) {
      for (let idx = 0; idx < SAMPLES; idx++) {
        const fp = frames[idx].pos;
        const dSq = (pos.x - fp.x) ** 2 + (pos.z - fp.z) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
    }
    lastHint = bestIdx;
    const f0 = frames[bestIdx];
    tempDiff.subVectors(pos, f0.pos);
    const along = tempDiff.dot(f0.tan);
    const segLen = totalLength / SAMPLES;
    const frac = THREE.MathUtils.clamp(along / segLen, -1, 1);
    const neighborIdx = (bestIdx + (frac >= 0 ? 1 : -1) + SAMPLES) % SAMPLES;
    const alpha = Math.abs(frac);
    const f1 = frames[neighborIdx];

    const roadPosI = new THREE.Vector3().lerpVectors(f0.pos, f1.pos, alpha);
    const rightI = new THREE.Vector3().lerpVectors(f0.right, f1.right, alpha).normalize();
    const upI = new THREE.Vector3().lerpVectors(f0.up, f1.up, alpha).normalize();
    const tanI = new THREE.Vector3().lerpVectors(f0.tan, f1.tan, alpha).normalize();

    const rel = new THREE.Vector3().subVectors(pos, roadPosI);
    const lateral = rel.dot(rightI);
    const roadY = roadPosI.y + lateral * (rightI.y / Math.max(0.5, Math.hypot(rightI.x, rightI.z)));
    const tNorm = ((bestIdx + frac) / SAMPLES + 1) % 1;

    return {
      index: bestIdx,
      t: tNorm,
      roadPos: roadPosI,
      roadY,
      lateral,
      tan: tanI,
      right: rightI,
      up: upI,
      bank: THREE.MathUtils.lerp(f0.bank, f1.bank, alpha),
      curvature: f0.curvature,
      sector: getSectorName(trackDef, tNorm),
    };
  }

  function sampleAtT(tNorm) {
    const u = ((tNorm % 1) + 1) % 1;
    const fIdx = u * SAMPLES;
    const i0 = Math.floor(fIdx) % SAMPLES;
    const i1 = (i0 + 1) % SAMPLES;
    const a = fIdx - Math.floor(fIdx);
    const f0 = frames[i0];
    const f1 = frames[i1];
    return {
      pos: new THREE.Vector3().lerpVectors(f0.pos, f1.pos, a),
      tan: new THREE.Vector3().lerpVectors(f0.tan, f1.tan, a).normalize(),
      right: new THREE.Vector3().lerpVectors(f0.right, f1.right, a).normalize(),
      up: new THREE.Vector3().lerpVectors(f0.up, f1.up, a).normalize(),
      curvature: f0.curvature,
    };
  }

  // Minimap projection
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLES; i += 4) {
    const p = frames[i].pos;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 32;
  minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const span = Math.max(maxX - minX, maxZ - minZ);
  const minimapPoints = [];
  for (let i = 0; i < SAMPLES; i += 6) {
    const p = frames[i].pos;
    minimapPoints.push({
      x: (p.x - minX + (span - (maxX - minX)) * 0.5) / span,
      y: (p.z - minZ + (span - (maxZ - minZ)) * 0.5) / span,
    });
  }

  function worldToMinimap(x, z) {
    return {
      x: (x - minX + (span - (maxX - minX)) * 0.5) / span,
      y: (z - minZ + (span - (maxZ - minZ)) * 0.5) / span,
    };
  }

  function setTimeOfDay(mode) {
    const isDay = mode === 'day';
    for (const item of nightEmissives) {
      item.mat.emissiveIntensity = isDay ? item.day : item.dusk;
    }
    if (waterShaderMat) {
      waterShaderMat.uniforms.uDeepColor.value.setHex(isDay ? 0x0a4a6e : 0x041220);
      waterShaderMat.uniforms.uShallowColor.value.setHex(isDay ? 0x1680a8 : 0x0a3854);
      waterShaderMat.uniforms.uSkyColor.value.setHex(isDay ? 0x99cbe8 : 0x1f355c);
      waterShaderMat.uniforms.uSunColor.value.setHex(isDay ? 0xfff5d6 : 0xff8c42);
    }
    crownMat.color.setHex(isDay ? 0x2a693d : trackDef.mood === 'forest' ? 0x164427 : 0x1a3d28);
    crownMat.sheenColor.setHex(isDay ? 0x9de67c : trackDef.mood === 'ghati' ? 0xffa04a : 0x56a868);
    for (const rm of godRayMats) {
      rm.opacity = isDay ? 0.065 : 0.09;
      rm.color.setHex(isDay ? 0xfff2c2 : trackDef.mood === 'ghati' ? 0xffaa55 : 0xffcfa0);
    }
  }

  function setWeather(weather) {
    if (weather === 'rain') {
      roadMat.roughness = 0.62;
      roadMat.metalness = 0.26;
      curbMat.roughness = 0.52;
    } else if (weather === 'mist') {
      roadMat.roughness = 0.78;
      roadMat.metalness = 0.18;
      curbMat.roughness = 0.64;
    } else {
      roadMat.roughness = 0.86;
      roadMat.metalness = 0.14;
      curbMat.roughness = 0.68;
    }
  }

  function update(dt) {
    if (waterShaderMat) {
      waterShaderMat.uniforms.uTime.value += dt;
    }
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        if (m.normalMap) m.normalMap.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        if (m.bumpMap) m.bumpMap.dispose();
        if (m.emissiveMap) m.emissiveMap.dispose();
        m.dispose();
      }
    });
  }

  return {
    trackDef,
    group,
    frames,
    totalLength,
    startFrame,
    minimapPoints,
    worldToMinimap,
    queryNearest,
    sampleAtT,
    setTimeOfDay,
    setWeather,
    update,
    dispose,
  };
}

function buildRibbonGeometry(frames, offsetA, offsetB, yOffA, yOffB) {
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const pA = f.pos.clone().addScaledVector(f.right, offsetA).addScaledVector(f.up, yOffA);
    const pB = f.pos.clone().addScaledVector(f.right, offsetB).addScaledVector(f.up, yOffB);
    pos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    norm.push(f.up.x, f.up.y, f.up.z, f.up.x, f.up.y, f.up.z);
    const v = i / SAMPLES;
    uv.push(0, v, 1, v);
    if (i < SAMPLES) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function buildSkirtGeometry(frames, offset, dropY) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const top = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, -0.04);
    const bot = new THREE.Vector3(top.x, Math.min(top.y - 0.5, dropY), top.z);
    pos.push(top.x, top.y, top.z, bot.x, bot.y, bot.z);
    if (i < SAMPLES) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildVerticalStrip(frames, offset, yLow, yHigh) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const lo = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, yLow);
    const hi = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, yHigh);
    pos.push(lo.x, lo.y, lo.z, hi.x, hi.y, hi.z);
    const u = i / SAMPLES;
    uv.push(u, 0, u, 1);
    if (i < SAMPLES) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildGantry(frame, title, subtitle, accent, maxAnisotropy, nightEmissives, isLandmark = false) {
  const g = new THREE.Group();
  g.position.copy(frame.pos);
  g.rotation.y = Math.atan2(frame.tan.x, frame.tan.z);

  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: isLandmark ? 1.85 : 2.2,
    roughness: 0.15,
  });
  nightEmissives.push({ mat: glowMat, dusk: isLandmark ? 1.85 : 2.2, day: 0.4 });

  const h = isLandmark ? 9.8 : 11.2;
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(isLandmark ? 0.8 : 1.1, h, isLandmark ? 0.9 : 1.3), trussMat);
    leg.position.set(side * (HALF_ROAD + 2.4), h * 0.5, 0);
    g.add(leg);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, h - 1.4, 0.2), glowMat);
    strip.position.set(side * (HALF_ROAD + 1.8), h * 0.48, -0.58);
    g.add(strip);
  }

  const bannerTex = createBannerTexture(title, subtitle, accent, maxAnisotropy);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0xffffff,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.88,
    roughness: 0.3,
  });
  nightEmissives.push({ mat: bannerMat, dusk: 0.88, day: 0.22 });

  const bh = isLandmark ? 2.8 : 3.6;
  const header = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 5.8, bh, isLandmark ? 1.1 : 1.5), [
    trussMat, trussMat, trussMat, trussMat, bannerMat, bannerMat,
  ]);
  header.position.set(0, h - bh * 0.5, 0);
  g.add(header);

  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 0.2, 0.25), glowMat);
  lightBar.position.set(0, h - bh - 0.12, -0.58);
  g.add(lightBar);

  return g;
}

function isTooCloseToTrack(pt, frames, minDist, skipIdx) {
  const minSq = minDist * minDist;
  for (let i = 0; i < SAMPLES; i += 4) {
    if (Math.abs(i - skipIdx) < 12) continue;
    const fp = frames[i].pos;
    if ((pt.x - fp.x) ** 2 + (pt.z - fp.z) ** 2 < minSq) return true;
  }
  return false;
}
