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
const SAMPLES = 1080;

function scalePts(raw, sxz, sy = 1) {
  return raw.map((p) => new THREE.Vector3(p[0] * sxz, p[1] * sy, p[2] * sxz));
}

export const TRACKS = [
  {
    id: 'kuchinda-town',
    name: 'Kuchinda Town & Shri Annapurna',
    shortName: 'KUCHINDA TOWN',
    envTag: 'URBAN · LANDMARKS',
    subtitle: 'Shri Annapurna · Pancha Mukhi · Mandir · DHA · Jail',
    lengthLabel: '10.5 KM',
    accent: '#00e5ff',
    mood: 'town',
    fogDensity: 0.00095,
    points: scalePts([
      [0, 0.0, 20], [0, 0.0, -90], [0, 0.0, -210], [18, 0.4, -318],
      [98, 1.4, -412], [215, 2.4, -445], [345, 2.8, -398], [468, 3.8, -438],
      [580, 6.2, -412], [662, 8.1, -335], [685, 8.6, -235], [685, 8.6, -110],
      [685, 8.6, 15], [685, 8.6, 135], [668, 7.0, 248], [605, 4.4, 342],
      [498, 3.2, 368], [412, 4.6, 286], [315, 6.0, 260], [236, 4.6, 358],
      [148, 2.0, 430], [52, 0.4, 392], [8, 0.0, 305], [0, 0.0, 195], [0, 0.0, 105],
    ], 3.68, 1.25),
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
      { t: 0.16, title: 'PANCHA MUKHI CHAWK', subtitle: 'KUCHINDA TOWN CENTER', color: '#ff8c1a' },
      { t: 0.29, title: 'MANDIR CHAWK', subtitle: 'MAIN MARKET BOULEVARD', color: '#facc15' },
      { t: 0.58, title: 'KUCHINDA DHA', subtitle: 'FOREST APPROACH SECTOR', color: '#22c55e' },
      { t: 0.72, title: 'KUCHINDA JAIL', subtitle: 'HIGHWAY EXIT SWEEPERS', color: '#ff2e4c' },
    ],
    water: { x: 685 * 3.68, y: -1.8, z: -55 * 3.68, w: 2100, d: 1700 },
    pylons: [
      { x: 685 * 3.68, y: 8.6 * 1.25, z: -180 * 3.68 },
      { x: 685 * 3.68, y: 8.6 * 1.25, z: -30 * 3.68 },
      { x: 685 * 3.68, y: 8.6 * 1.25, z: 100 * 3.68 },
    ],
    busStopT: 0.24,
    cityRanges: [[0, 0.37], [0.87, 1.0]],
    forestRanges: [[0.54, 0.84]],
    bridgeRanges: [[0.38, 0.53]],
    dualLampRanges: [[0.0, 0.16], [0.38, 0.53], [0.80, 1.0]],
  },
  {
    id: 'kharla-bridge',
    name: 'Kharla River Bridge & Cliff Run',
    shortName: 'KHARLA BRIDGE',
    envTag: 'RIVER · CLIFFS',
    subtitle: 'Long river bridge spans & rocky cliff walls',
    lengthLabel: '11.0 KM',
    accent: '#38bdf8',
    mood: 'bridge',
    fogDensity: 0.00085,
    points: scalePts([
      [0, 9.2, 160], [0, 9.2, 20], [0, 9.2, -130], [0, 9.2, -280],
      [24, 7.6, -405], [120, 4.0, -490], [260, 2.5, -505], [385, 3.0, -420],
      [440, 4.2, -270], [445, 5.5, -90], [435, 6.2, 95], [385, 4.5, 255],
      [270, 3.0, 345], [130, 3.6, 338], [32, 6.5, 275],
    ], 4.95, 1.35),
    sectors: [
      { start: 0.0, end: 0.24, name: 'KHARLA GRAND BRIDGE SPAN' },
      { start: 0.24, end: 0.45, name: 'NORTH RIVER CLIFF WALLS' },
      { start: 0.45, end: 0.72, name: 'RIVERSIDE PROMENADE' },
      { start: 0.72, end: 0.96, name: 'CABLE BRIDGE APPROACH' },
      { start: 0.96, end: 1.01, name: 'KHARLA GRAND BRIDGE SPAN' },
    ],
    landmarks: [
      { t: 0.14, title: 'KHARLA RIVER BRIDGE', subtitle: 'LONG SPAN CROSSING', color: '#00e5ff' },
      { t: 0.40, title: 'RIVER CLIFF RUN', subtitle: 'ROCK FACE CORRIDOR', color: '#38bdf8' },
      { t: 0.64, title: 'WATERFRONT BAY', subtitle: 'HIGH-SPEED SWEEPER', color: '#0ea5e9' },
    ],
    water: { x: 400, y: -2.0, z: -200, w: 3400, d: 5200 },
    pylons: [
      { x: 0, y: 9.2 * 1.35, z: 110 * 4.95 },
      { x: 0, y: 9.2 * 1.35, z: -15 * 4.95 },
      { x: 0, y: 9.2 * 1.35, z: -145 * 4.95 },
      { x: 0, y: 9.2 * 1.35, z: -265 * 4.95 },
    ],
    cliffRanges: [[0.24, 0.46], [0.68, 0.88]],
    cliffSide: -1,
    cityRanges: [[0.48, 0.66]],
    forestRanges: [[0.26, 0.44]],
    bridgeRanges: [[0.0, 0.24], [0.90, 1.0]],
    dualLampRanges: [[0.0, 1.0]],
    mountainRidges: true,
  },
  {
    id: 'forest-hairpins',
    name: 'Kuchinda Forest & Tunnel Run',
    shortName: 'FOREST TUNNEL',
    envTag: 'FOREST · TUNNELS',
    subtitle: 'Dense canopy forest & 3 illuminated rock tunnels',
    lengthLabel: '11.5 KM',
    accent: '#22c55e',
    mood: 'forest',
    fogDensity: 0.00125,
    points: scalePts([
      [0, 0.0, 60], [0, 0.0, -90], [0, 1.5, -240], [65, 4.0, -355],
      [190, 6.2, -370], [245, 7.5, -250], [205, 8.8, -110], [295, 10.0, 0],
      [435, 9.2, 20], [495, 6.5, -105], [480, 3.8, -265], [560, 2.0, -355],
      [655, 2.2, -255], [665, 3.2, -90], [650, 4.0, 95], [560, 2.6, 225],
      [410, 1.4, 245], [250, 0.6, 225], [105, 0.2, 200], [18, 0.0, 150],
    ], 4.0, 1.6),
    sectors: [
      { start: 0.0, end: 0.16, name: 'TIMBER GATE STRAIGHT' },
      { start: 0.16, end: 0.36, name: 'EAST SAL TUNNEL' },
      { start: 0.36, end: 0.56, name: 'CANOPY RIDGE TUNNEL' },
      { start: 0.56, end: 0.78, name: 'DEEP FOREST HAIRPINS' },
      { start: 0.78, end: 0.94, name: 'OLD MILL ROCK TUNNEL' },
      { start: 0.94, end: 1.01, name: 'TIMBER GATE STRAIGHT' },
    ],
    landmarks: [
      { t: 0.19, title: 'EAST SAL TUNNEL', subtitle: 'ILLUMINATED ROCK PORTAL', color: '#22c55e' },
      { t: 0.59, title: 'FOREST HAIRPINS', subtitle: 'CANOPY DRIFT SECTOR', color: '#ff8c1a' },
    ],
    tunnelRanges: [[0.20, 0.25], [0.44, 0.49], [0.81, 0.86]],
    water: null,
    pylons: [],
    cityRanges: [],
    forestRanges: [[0.0, 1.0]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 0.12], [0.90, 1.0]],
    mountainRidges: true,
  },
  {
    id: 'biju-expressway',
    name: 'Biju Expressway Mega Run',
    shortName: 'EXPRESSWAY',
    envTag: 'HIGHWAY · 320+ KM/H',
    subtitle: 'Long straights, toll plazas & overpass gantries',
    lengthLabel: '12.0 KM',
    accent: '#ff8c1a',
    mood: 'expressway',
    fogDensity: 0.0008,
    points: scalePts([
      [0, 0.0, 180], [0, 0.0, 0], [0, 0.0, -190], [0, 0.0, -370], [0, 0.0, -530],
      [45, 1.2, -665], [175, 2.0, -720], [310, 1.2, -665], [360, 0.0, -520],
      [360, 0.0, -330], [360, 0.0, -130], [360, 0.0, 70], [360, 0.0, 230],
      [305, 1.2, 360], [180, 2.0, 408], [55, 1.0, 355],
    ], 4.52, 1.2),
    sectors: [
      { start: 0.0, end: 0.24, name: 'BIJU NORTH DRAG STRAIGHT' },
      { start: 0.24, end: 0.44, name: 'NORTH BANKED BOWL' },
      { start: 0.44, end: 0.72, name: 'TOLL PLAZA RETURN PULL' },
      { start: 0.72, end: 0.94, name: 'SOUTH APEX SWEEPER' },
      { start: 0.94, end: 1.01, name: 'BIJU NORTH DRAG STRAIGHT' },
    ],
    landmarks: [
      { t: 0.12, title: 'BIJU EXPRESSWAY', subtitle: 'TOP SPEED ZONE · 320+ KM/H', color: '#ff8c1a' },
      { t: 0.56, title: 'OVERDRIVE STRAIGHT', subtitle: 'HIGHWAY NOS RUN', color: '#00e5ff' },
    ],
    tollTs: [0.18, 0.61],
    water: null,
    pylons: [],
    cityRanges: [[0.0, 0.22], [0.46, 0.68]],
    forestRanges: [[0.25, 0.43], [0.71, 0.91]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 1.0]],
  },
  {
    id: 'badrama-ghati',
    name: 'Badrama Ghati',
    shortName: 'BADRAMA GHATI',
    envTag: 'MOUNTAIN · SWITCHBACKS',
    subtitle: 'Pronounced climb, rock cliffs, valley drop & tunnels',
    lengthLabel: '11.5 KM',
    accent: '#ff3b5c',
    mood: 'ghati',
    fogDensity: 0.00095,
    points: scalePts([
      [0, 0.0, 40], [0, 1.5, -110], [12, 6.0, -260], [90, 13.5, -385],
      [235, 21.0, -420], [365, 27.0, -340], [415, 31.0, -195], [535, 33.0, -145],
      [655, 34.0, -235], [735, 30.0, -365], [840, 23.0, -330], [865, 16.0, -165],
      [800, 10.0, -5], [730, 5.5, 155], [605, 3.0, 255], [445, 5.5, 215],
      [295, 4.0, 265], [145, 1.8, 290], [38, 0.5, 200],
    ], 3.92, 1.9),
    sectors: [
      { start: 0.0, end: 0.16, name: 'GHATI BASE STRAIGHT' },
      { start: 0.16, end: 0.34, name: 'CLIFFSIDE ASCENT (+65M)' },
      { start: 0.34, end: 0.52, name: 'BADRAMA SUMMIT TUNNEL' },
      { start: 0.52, end: 0.72, name: 'EAGLE DROP SWITCHBACKS' },
      { start: 0.72, end: 0.90, name: 'VALLEY S-BENDS' },
      { start: 0.90, end: 1.01, name: 'GHATI BASE STRAIGHT' },
    ],
    landmarks: [
      { t: 0.24, title: 'BADRAMA GHATI', subtitle: 'MOUNTAIN CLIMB · +65M', color: '#ff3b5c' },
      { t: 0.44, title: 'SUMMIT CREST', subtitle: 'VALLEY OVERLOOK · 65M', color: '#facc15' },
      { t: 0.65, title: 'EAGLE DROP', subtitle: 'ROCK-CUT DESCENT', color: '#ff8c1a' },
    ],
    cliffRanges: [[0.14, 0.42], [0.54, 0.78]],
    cliffSide: 1,
    tunnelRanges: [[0.38, 0.42], [0.68, 0.72]],
    water: null,
    pylons: [],
    cityRanges: [],
    forestRanges: [[0.06, 0.95]],
    bridgeRanges: [],
    dualLampRanges: [[0.0, 0.16], [0.37, 0.46], [0.88, 1.0]],
    mountainRidges: true,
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
 * Builds any of the 5 ~10–12 km bespoke closed-loop 4-lane circuits using InstancedMesh
 * scenery props for smooth 60 FPS across massive scale.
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
  const segLen = totalLength / SAMPLES;

  for (let i = 0; i < SAMPLES; i++) {
    const prev = rawTans[(i - 2 + SAMPLES) % SAMPLES];
    const next = rawTans[(i + 2) % SAMPLES];
    const tan = rawTans[i];
    const dTan = new THREE.Vector3().subVectors(next, prev);
    const rightFlat = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    rawCurvatures[i] = dTan.dot(rightFlat) / (4 * segLen);
  }

  const bankAngles = new Float32Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    let sum = 0;
    for (let k = -5; k <= 5; k++) {
      sum += rawCurvatures[(i + k + SAMPLES) % SAMPLES];
    }
    const avgCurv = sum / 11;
    const isBridge = inRanges(i / SAMPLES, trackDef.bridgeRanges);
    bankAngles[i] = isBridge ? 0 : THREE.MathUtils.clamp(avgCurv * 20.0, -0.14, 0.14);
  }

  // Track bounding box center for massive seamless terrain placement
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const pos = rawPts[i];
    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;
    const tan = rawTans[i];
    const rightBase = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
    const upBase = new THREE.Vector3().crossVectors(rightBase, tan).normalize();
    const bank = bankAngles[i];
    const rotQ = new THREE.Quaternion().setFromAxisAngle(tan, bank);
    const right = rightBase.clone().applyQuaternion(rotQ).normalize();
    const up = upBase.clone().applyQuaternion(rotQ).normalize();
    frames.push({ t: i / SAMPLES, s: i * segLen, pos, tan, right, up, curvature: rawCurvatures[i], bank });
  }
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const group = new THREE.Group();
  const nightEmissives = [];
  const godRayMats = [];
  let waterShaderMat = null;

  // ---------------- 1. ROAD SURFACE (Silky Realistic Asphalt + Relief) ----------------
  const asphaltTex = createAsphaltTextures(maxAnisotropy);
  const asphaltNormal = createAsphaltNormalMap(maxAnisotropy);
  const vRepeat = totalLength / 22.0;
  asphaltTex.map.repeat.set(1, vRepeat);
  asphaltTex.roughnessMap.repeat.set(1, vRepeat);
  asphaltTex.bumpMap.repeat.set(1, vRepeat);
  asphaltNormal.repeat.set(1, vRepeat);

  const roadPos = [];
  const roadNorm = [];
  const roadUv = [];
  const roadIdx = [];
  const leftEdge = new THREE.Vector3();
  const rightEdge = new THREE.Vector3();

  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const v = i / SAMPLES;
    leftEdge.copy(f.pos).addScaledVector(f.right, -HALF_ROAD);
    rightEdge.copy(f.pos).addScaledVector(f.right, HALF_ROAD);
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
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.92, metalness: 0.08 });
  group.add(
    new THREE.Mesh(buildRibbonGeometry(frames, -HALF_ROAD - 1.7, -HALF_ROAD, -0.02, 0.0), shoulderMat),
    new THREE.Mesh(buildRibbonGeometry(frames, HALF_ROAD, HALF_ROAD + 1.7, 0.0, -0.02), shoulderMat)
  );
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x20252d, roughness: 0.95, metalness: 0.05, side: THREE.DoubleSide });
  group.add(
    new THREE.Mesh(buildSkirtGeometry(frames, -HALF_ROAD - 1.65, -4.5), skirtMat),
    new THREE.Mesh(buildSkirtGeometry(frames, HALF_ROAD + 1.65, -4.5), skirtMat)
  );

  const curbTex = createCurbTexture(maxAnisotropy);
  const curbNormal = createCurbNormalMap(maxAnisotropy);
  curbTex.repeat.set(1, totalLength / 8.0);
  curbNormal.repeat.set(1, totalLength / 8.0);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    normalMap: curbNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.68,
    metalness: 0.08,
  });
  group.add(
    new THREE.Mesh(buildRibbonGeometry(frames, -HALF_ROAD - 0.82, -HALF_ROAD - 0.02, 0.08, 0.015), curbMat),
    new THREE.Mesh(buildRibbonGeometry(frames, HALF_ROAD + 0.02, HALF_ROAD + 0.82, 0.015, 0.08), curbMat)
  );

  // ---------------- 3. GALVANIZED STEEL GUARDRAILS + POSTS ----------------
  const railTex = createGuardrailTexture(maxAnisotropy);
  railTex.repeat.set(totalLength / 6.5, 1);
  const railMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.36, metalness: 0.78, side: THREE.DoubleSide });
  group.add(
    new THREE.Mesh(buildVerticalStrip(frames, -GUARDRAIL_OFFSET, 0.28, 0.86), railMat),
    new THREE.Mesh(buildVerticalStrip(frames, GUARDRAIL_OFFSET, 0.28, 0.86), railMat)
  );

  const postStep = 6;
  const postCount = Math.floor(SAMPLES / postStep) * 2;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.5, metalness: 0.7 }), postCount);
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  for (let i = 0; i < SAMPLES; i += postStep) {
    const f = frames[i];
    const yaw = Math.atan2(f.tan.x, f.tan.z);
    for (const side of [-1, 1]) {
      dummy.position.copy(f.pos).addScaledVector(f.right, side * (GUARDRAIL_OFFSET + 0.08)).addScaledVector(f.up, 0.42);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(pIdx++, dummy.matrix);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  // ---------------- 4. START / FINISH, LANDMARKS & TOLL OVERPASSES ----------------
  const startFrame = frames[0];
  const startDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH, 7.6),
    new THREE.MeshStandardMaterial({
      map: createStartLineTexture(maxAnisotropy),
      transparent: true,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  startDecal.position.copy(startFrame.pos).addScaledVector(startFrame.up, 0.03);
  startDecal.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(startFrame.right, startFrame.tan, startFrame.up));
  group.add(startDecal);

  group.add(buildGantry(startFrame, 'NFS: KUCHINDA', `${trackDef.shortName} · ${trackDef.lengthLabel}`, trackDef.accent, maxAnisotropy, nightEmissives));

  for (const lm of trackDef.landmarks || []) {
    const f = frames[Math.floor(lm.t * SAMPLES) % SAMPLES];
    group.add(buildGantry(f, lm.title, lm.subtitle, lm.color, maxAnisotropy, nightEmissives, true));
  }

  // Biju Expressway Toll Plaza / Overpass structures
  for (const tt of trackDef.tollTs || []) {
    const f = frames[Math.floor(tt * SAMPLES) % SAMPLES];
    group.add(buildTollOverpass(f, maxAnisotropy, nightEmissives));
  }

  // ---------------- 5. ILLUMINATED ROCK / MOUNTAIN TUNNELS ----------------
  if (trackDef.tunnelRanges?.length) {
    const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.88, metalness: 0.1, side: THREE.DoubleSide });
    const tunnelLightMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffb347, emissiveIntensity: 2.2 });
    nightEmissives.push({ mat: tunnelLightMat, dusk: 2.2, day: 0.9 });
    const archGeo = new THREE.CylinderGeometry(HALF_ROAD + 2.4, HALF_ROAD + 2.4, 24, 14, 1, true, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);
    const stripGeo = new THREE.BoxGeometry(0.45, 0.18, 12);

    for (const [ta, tb] of trackDef.tunnelRanges) {
      const i0 = Math.floor(ta * SAMPLES);
      const i1 = Math.floor(tb * SAMPLES);
      for (let i = i0; i < i1; i += 2) {
        const f = frames[i % SAMPLES];
        const arch = new THREE.Mesh(archGeo, tunnelWallMat);
        arch.position.copy(f.pos).addScaledVector(f.up, -0.4);
        arch.rotation.y = Math.atan2(f.tan.x, f.tan.z);
        arch.scale.set(1.0, 0.85, 1.0);
        group.add(arch);

        const light = new THREE.Mesh(stripGeo, tunnelLightMat);
        light.position.copy(f.pos).addScaledVector(f.up, 9.2);
        light.rotation.y = Math.atan2(f.tan.x, f.tan.z);
        group.add(light);
      }
    }
  }

  // ---------------- 6. RIVER WATER SHADER & BRIDGE PYLONS ----------------
  if (trackDef.water) {
    const wc = trackDef.water;
    waterShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x041220) },
        uShallowColor: { value: new THREE.Color(0x0a3854) },
        uSkyColor: { value: new THREE.Color(0x1f355c) },
        uSunColor: { value: new THREE.Color(0xff8c42) },
        uSunDir: { value: new THREE.Vector3(-0.58, 0.18, -0.79).normalize() },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec3 p = position;
          p.z += sin(p.x * 0.04 + uTime * 1.1) * 0.22 + cos(p.y * 0.05 - uTime * 0.9) * 0.18;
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
        float caust(vec2 p, float t) {
          vec2 i = floor(p); vec2 f = fract(p); float m = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 nb = vec2(float(x), float(y));
            vec2 h = fract(sin(vec2(dot(i + nb, vec2(127.1, 311.7)), dot(i + nb, vec2(269.5, 183.3)))) * 43758.5453);
            m = min(m, length(nb + 0.5 + 0.4 * sin(t + 6.28 * h) - f));
          }
          return pow(max(smoothstep(0.08, 0.65, m), 0.0001), 2.4);
        }
        void main() {
          vec2 fl = vWorldPos.xz * 0.028 + vec2(uTime * 0.14, uTime * 0.09);
          float c = clamp((caust(fl, uTime * 0.8) + caust(fl * 1.5 - vec2(uTime * 0.18, -uTime * 0.1), uTime)) * 0.5, 0.0, 1.0);
          vec3 N = normalize(vec3(cos(vWorldPos.x * 0.1 + uTime * 1.4) * 0.14, 1.0, sin(vWorldPos.z * 0.12 + uTime * 1.2) * 0.14));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
          vec3 col = mix(mix(uDeepColor, uShallowColor, c * 0.55) + vec3(0.08, 0.4, 0.55) * c * 0.4, uSkyColor, fres * 0.72);
          col += uSunColor * pow(max(dot(N, normalize(uSunDir + V)), 0.0001), 48.0) * 1.1;
          gl_FragColor = vec4(clamp(col, 0.0, 1.8), 1.0);
        }
      `,
    });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(wc.w, wc.d, 48, 36), waterShaderMat);
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(wc.x, wc.y, wc.z);
    group.add(wm);
  }

  if (trackDef.pylons?.length) {
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.55, metalness: 0.25 });
    const bridgeGlow = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00d9ff, emissiveIntensity: 1.9 });
    nightEmissives.push({ mat: bridgeGlow, dusk: 1.9, day: 0.35 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.5 });

    for (const py of trackDef.pylons) {
      const pg = new THREE.Group();
      pg.position.set(py.x, py.y, py.z);
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.9, 44, 2.4), pylonMat);
        col.position.set(side * (HALF_ROAD + 2.4), 20, 0);
        pg.add(col);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 38, 0.32), bridgeGlow);
        strip.position.set(side * (HALF_ROAD + 1.35), 20, 0);
        pg.add(strip);
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 18, 4.0), pylonMat);
        pier.position.set(side * (HALF_ROAD + 1.8), -8.5, 0);
        pg.add(pier);
        for (const dz of [-48, -32, -16, 16, 32, 48]) {
          const st = new THREE.Vector3(side * (HALF_ROAD + 2.2), 38, 0);
          const en = new THREE.Vector3(side * (HALF_ROAD + 1.15), 0.8, dz);
          const dr = new THREE.Vector3().subVectors(en, st);
          const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, dr.length(), 5), cableMat);
          cab.position.copy(st).addScaledVector(dr, 0.5);
          cab.quaternion.setFromUnitVectors(worldUp, dr.normalize());
          pg.add(cab);
        }
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 6.8, 1.9, 2.4), pylonMat);
      beam.position.set(0, 33, 0);
      pg.add(beam);
      group.add(pg);
    }
  }

  // ---------------- 7. ROCKY CLIFF WALLS (River Cliff Run & Badrama Ghati) ----------------
  const rand = seededRand(202612 + trackDef.id.length * 131);
  if (trackDef.cliffRanges?.length) {
    const cliffPts = [];
    for (let i = 0; i < SAMPLES; i += 3) {
      const f = frames[i];
      if (!inRanges(f.t, trackDef.cliffRanges)) continue;
      if (inRanges(f.t, trackDef.tunnelRanges)) continue;
      cliffPts.push({
        pos: f.pos.clone().addScaledVector(f.right, (trackDef.cliffSide || -1) * (HALF_ROAD + 14 + rand() * 5)),
        yaw: Math.atan2(f.tan.x, f.tan.z),
        sx: 1.0 + rand() * 0.7,
        sy: 1.0 + rand() * 1.1,
        sz: 1.2 + rand() * 0.9,
      });
    }
    const cliffGeo = new THREE.DodecahedronGeometry(11, 1);
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.95, metalness: 0.04 });
    const cliffs = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffPts.length);
    cliffPts.forEach((cp, idx) => {
      dummy.position.set(cp.pos.x, cp.pos.y + 8 * cp.sy, cp.pos.z);
      dummy.rotation.set(rand() * 0.2, cp.yaw + rand() * 0.5, rand() * 0.2);
      dummy.scale.set(cp.sx, cp.sy, cp.sz);
      dummy.updateMatrix();
      cliffs.setMatrixAt(idx, dummy.matrix);
    });
    cliffs.instanceMatrix.needsUpdate = true;
    group.add(cliffs);
  }

  // Distant Mountain Ridge silhouettes (Badrama Ghati / Forest / Cliff Run)
  if (trackDef.mountainRidges) {
    const ridgeGeo = new THREE.ConeGeometry(420, 380, 6);
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x161d29, roughness: 0.98 });
    const count = 18;
    const ridges = new THREE.InstancedMesh(ridgeGeo, ridgeMat, count);
    const dist = Math.max(maxX - minX, maxZ - minZ) * 0.72 + 450;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      dummy.position.set(centerX + Math.cos(a) * dist, 140 + rand() * 90, centerZ + Math.sin(a) * dist);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const s = 1.0 + rand() * 0.9;
      dummy.scale.set(s * 1.4, s, s);
      dummy.updateMatrix();
      ridges.setMatrixAt(i, dummy.matrix);
    }
    ridges.instanceMatrix.needsUpdate = true;
    group.add(ridges);
  }

  // ---------------- 8. KUCHINDA BUS STOP BAY ----------------
  if (typeof trackDef.busStopT === 'number') {
    const bf = frames[Math.floor(SAMPLES * trackDef.busStopT)];
    const bg = new THREE.Group();
    bg.position.copy(bf.pos).addScaledVector(bf.right, -(HALF_ROAD + 6.2));
    bg.rotation.y = Math.atan2(bf.tan.x, bf.tan.z);
    const sm = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
    const can = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 16), sm);
    can.position.set(0, 3.8, 0);
    bg.add(can);
    const bt = createBannerTexture('KUCHINDA BUS STOP', 'MAIN MARKET BAY', '#ff8c1a', maxAnisotropy);
    const bm = new THREE.MeshStandardMaterial({ map: bt, emissive: 0xff8c1a, emissiveMap: bt, emissiveIntensity: 0.9 });
    nightEmissives.push({ mat: bm, dusk: 0.9, day: 0.18 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.6, 8.5), bm);
    sign.position.set(2.4, 4.4, 0);
    bg.add(sign);
    group.add(bg);
  }

  // ---------------- 9. STREETLIGHTS (Instanced) ----------------
  const poleStep = 11;
  const lampPoles = [];
  for (let i = 0; i < SAMPLES; i += poleStep) {
    const f = frames[i];
    if (inRanges(f.t, trackDef.tunnelRanges)) continue;
    const dual = inRanges(f.t, trackDef.dualLampRanges);
    const sides = dual ? [-1, 1] : [i % (poleStep * 2) === 0 ? -1 : 1];
    for (const side of sides) lampPoles.push({ f, side });
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5, metalness: 0.72 });
  const warmBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: 0xffb347, emissiveIntensity: 2.3 });
  nightEmissives.push({ mat: warmBulbMat, dusk: 2.3, day: 0.1 });

  const polesInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 8.2, 6), poleMat, lampPoles.length);
  const armsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.12, 0.14), poleMat, lampPoles.length);
  const bulbsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.14, 0.36), warmBulbMat, lampPoles.length);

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

  // ---------------- 10. COMPACT GLOWING CORNER CHEVRONS ----------------
  const chevTex = createChevronTexture(maxAnisotropy);
  const chevMat = new THREE.MeshStandardMaterial({ map: chevTex, emissive: 0xff6b00, emissiveMap: chevTex, emissiveIntensity: 1.9 });
  nightEmissives.push({ mat: chevMat, dusk: 1.9, day: 0.45 });
  const chevGeo = new THREE.BoxGeometry(1.65, 1.05, 0.12);
  for (let i = 0; i < SAMPLES; i += 6) {
    const f = frames[i];
    if (Math.abs(f.curvature) > 0.0014 && !inRanges(f.t, trackDef.tunnelRanges)) {
      const outer = f.curvature > 0 ? -1 : 1;
      const cPos = f.pos.clone().addScaledVector(f.right, outer * (GUARDRAIL_OFFSET + 0.95)).add(new THREE.Vector3(0, 1.65, 0));
      const sign = new THREE.Mesh(chevGeo, chevMat);
      sign.position.copy(cPos);
      sign.lookAt(f.pos.clone().addScaledVector(f.tan, -18).add(new THREE.Vector3(0, 1.65, 0)));
      if (f.curvature < 0) sign.scale.x = -1;
      group.add(sign);
    }
  }

  // ---------------- 11. MASSIVE SEAMLESS TERRAIN, BUILDINGS & ORGANIC TREES ----------------
  const groundTex = createGroundTexture(maxAnisotropy);
  groundTex.repeat.set(160, 160);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(16000, 16000),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0.04 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(centerX, -3.2, centerZ);
  ground.receiveShadow = true;
  group.add(ground);

  // Instanced city buildings (super fast across 10–12 km!)
  const facadeTex = createBuildingFacadeTexture(1, maxAnisotropy);
  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex.map,
    emissive: 0xffffff,
    emissiveMap: facadeTex.emissiveMap,
    emissiveIntensity: 0.72,
    roughness: 0.74,
    metalness: 0.14,
  });
  nightEmissives.push({ mat: buildingMat, dusk: 0.72, day: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  const bList = [];
  for (let i = 0; i < SAMPLES; i += 6) {
    const f = frames[i];
    if (!inRanges(f.t, trackDef.cityRanges)) continue;
    for (const side of [-1, 1]) {
      if (trackDef.busStopT && side === -1 && Math.abs(f.t - trackDef.busStopT) < 0.015) continue;
      if (rand() < 0.28) continue;
      const bp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 22 + rand() * 24));
      bList.push({
        x: bp.x,
        y: bp.y - 2.0,
        z: bp.z,
        yaw: Math.atan2(f.tan.x, f.tan.z),
        w: 14 + rand() * 14,
        h: 12 + rand() * 32,
        d: 14 + rand() * 16,
      });
    }
  }
  if (bList.length) {
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bInst = new THREE.InstancedMesh(bGeo, [buildingMat, buildingMat, roofMat, roofMat, buildingMat, buildingMat], bList.length);
    const cInst = new THREE.InstancedMesh(bGeo, roofMat, bList.length);
    bList.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.h * 0.5, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(b.x, b.y + b.h + 0.45, b.z);
      dummy.scale.set(b.w + 1.0, 0.9, b.d + 1.0);
      dummy.updateMatrix();
      cInst.setMatrixAt(idx, dummy.matrix);
    });
    bInst.instanceMatrix.needsUpdate = true;
    cInst.instanceMatrix.needsUpdate = true;
    group.add(bInst, cInst);
  }

  // Organic multi-part rounded sal tree canopies (InstancedMesh!)
  const treePositions = [];
  for (let i = 0; i < SAMPLES; i += 2) {
    const f = frames[i];
    if (inRanges(f.t, trackDef.bridgeRanges) || inRanges(f.t, trackDef.tunnelRanges)) continue;
    const dense = inRanges(f.t, trackDef.forestRanges);
    const density = dense ? (trackDef.mood === 'forest' ? 2 : 1) : (i % 6 === 0 ? 1 : 0);
    for (let k = 0; k < density; k++) {
      const side = rand() > 0.5 ? 1 : -1;
      if (trackDef.cliffRanges && inRanges(f.t, trackDef.cliffRanges) && side === trackDef.cliffSide) continue;
      const tp = f.pos.clone().addScaledVector(f.right, side * (HALF_ROAD + 14 + rand() * 58));
      if (trackDef.water) {
        const wc = trackDef.water;
        if (Math.abs(tp.x - wc.x) < wc.w * 0.42 && Math.abs(tp.z - wc.z) < wc.d * 0.42) continue;
      }
      treePositions.push({ x: tp.x, y: Math.max(-2.6, tp.y - 1.5), z: tp.z, s: 0.95 + rand() * 1.45 });
    }
  }

  const crownMat = new THREE.MeshPhysicalMaterial({
    color: 0x245536,
    emissive: trackDef.mood === 'ghati' ? 0x381d0a : 0x102818,
    emissiveIntensity: 0.22,
    roughness: 0.82,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(trackDef.mood === 'ghati' ? 0xffa652 : 0x62b875),
  });
  nightEmissives.push({ mat: crownMat, dusk: 0.22, day: 0.08 });

  const crownGeo1 = new THREE.IcosahedronGeometry(3.3, 1);
  crownGeo1.scale(1.18, 0.72, 1.12);
  const crownGeo2 = new THREE.IcosahedronGeometry(2.4, 1);
  crownGeo2.scale(1.1, 0.78, 1.05);

  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.42, 4.8, 7), new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 }), treePositions.length);
  const crowns1 = new THREE.InstancedMesh(crownGeo1, crownMat, treePositions.length);
  const crowns2 = new THREE.InstancedMesh(crownGeo2, crownMat, treePositions.length);
  const tints = [new THREE.Color(0x2d6a3e), new THREE.Color(0x1f5531), new THREE.Color(0x3b7843), new THREE.Color(0x285a35)];

  treePositions.forEach((tp, idx) => {
    const yaw = rand() * Math.PI * 2;
    dummy.position.set(tp.x, tp.y + 2.3 * tp.s, tp.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tp.x, tp.y + 5.7 * tp.s, tp.z);
    dummy.updateMatrix();
    crowns1.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tp.x + Math.cos(yaw) * 1.65 * tp.s, tp.y + 6.5 * tp.s, tp.z + Math.sin(yaw) * 1.65 * tp.s);
    dummy.updateMatrix();
    crowns2.setMatrixAt(idx, dummy.matrix);
    const tCol = tints[idx % tints.length];
    crowns1.setColorAt(idx, tCol);
    crowns2.setColorAt(idx, tCol);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns1.instanceMatrix.needsUpdate = true;
  crowns2.instanceMatrix.needsUpdate = true;
  if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
  if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
  group.add(trunks, crowns1, crowns2);

  // Subtle angled God Ray shafts along Forest & Badrama Ghati
  if (trackDef.forestRanges?.length) {
    const rayMat = new THREE.MeshBasicMaterial({
      map: createGodRayTexture(),
      color: trackDef.mood === 'ghati' ? 0xffaa55 : 0xffe0a8,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    godRayMats.push(rayMat);
    const rayGeo = new THREE.PlaneGeometry(18, 52);
    for (let i = 0; i < SAMPLES; i += 64) {
      const f = frames[i];
      if (!inRanges(f.t, trackDef.forestRanges) || inRanges(f.t, trackDef.tunnelRanges)) continue;
      const sh = new THREE.Mesh(rayGeo, rayMat);
      sh.position.copy(f.pos).addScaledVector(f.right, (rand() - 0.5) * 12).add(new THREE.Vector3(0, 22, 0));
      sh.rotation.set(0.18, Math.atan2(f.tan.x, f.tan.z) + 0.35, -0.46);
      group.add(sh);
    }
  }

  // ---------------- 12. ZERO-GC SPLINE QUERIES ----------------
  const _rel = new THREE.Vector3();
  const _roadPos = new THREE.Vector3();
  const _rightI = new THREE.Vector3();
  const _upI = new THREE.Vector3();
  const _tanI = new THREE.Vector3();
  let lastHint = 0;

  function queryNearest(pos, hintIndex = lastHint) {
    let bestIdx = hintIndex;
    let bestDistSq = Infinity;
    for (let k = -36; k <= 36; k++) {
      const idx = (hintIndex + k + SAMPLES) % SAMPLES;
      const fp = frames[idx].pos;
      const dSq = (pos.x - fp.x) ** 2 + (pos.z - fp.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 4000) {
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
    _rel.subVectors(pos, f0.pos);
    const frac = THREE.MathUtils.clamp(_rel.dot(f0.tan) / segLen, -1, 1);
    const f1 = frames[(bestIdx + (frac >= 0 ? 1 : -1) + SAMPLES) % SAMPLES];
    const alpha = Math.abs(frac);

    _roadPos.lerpVectors(f0.pos, f1.pos, alpha);
    _rightI.lerpVectors(f0.right, f1.right, alpha).normalize();
    _upI.lerpVectors(f0.up, f1.up, alpha).normalize();
    _tanI.lerpVectors(f0.tan, f1.tan, alpha).normalize();
    _rel.subVectors(pos, _roadPos);
    const lateral = _rel.dot(_rightI);
    const roadY = _roadPos.y + lateral * (_rightI.y / Math.max(0.5, Math.hypot(_rightI.x, _rightI.z)));
    const tNorm = ((bestIdx + frac) / SAMPLES + 1) % 1;

    return {
      index: bestIdx,
      t: tNorm,
      roadPos: _roadPos,
      roadY,
      lateral,
      tan: _tanI,
      right: _rightI,
      up: _upI,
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

  const pad = 120;
  const bMinX = minX - pad, bMaxX = maxX + pad, bMinZ = minZ - pad, bMaxZ = maxZ + pad;
  const span = Math.max(bMaxX - bMinX, bMaxZ - bMinZ);
  const minimapPoints = [];
  for (let i = 0; i < SAMPLES; i += 9) {
    const p = frames[i].pos;
    minimapPoints.push({
      x: (p.x - bMinX + (span - (bMaxX - bMinX)) * 0.5) / span,
      y: (p.z - bMinZ + (span - (bMaxZ - bMinZ)) * 0.5) / span,
    });
  }

  function worldToMinimap(x, z) {
    return {
      x: (x - bMinX + (span - (bMaxX - bMinX)) * 0.5) / span,
      y: (z - bMinZ + (span - (bMaxZ - bMinZ)) * 0.5) / span,
    };
  }

  function setTimeOfDay(mode) {
    const isDay = mode === 'day';
    for (const item of nightEmissives) item.mat.emissiveIntensity = isDay ? item.day : item.dusk;
    if (waterShaderMat) {
      waterShaderMat.uniforms.uDeepColor.value.setHex(isDay ? 0x0a4a6e : 0x041220);
      waterShaderMat.uniforms.uShallowColor.value.setHex(isDay ? 0x1680a8 : 0x0a3854);
      waterShaderMat.uniforms.uSkyColor.value.setHex(isDay ? 0x99cbe8 : 0x1f355c);
      waterShaderMat.uniforms.uSunColor.value.setHex(isDay ? 0xfff5d6 : 0xff8c42);
    }
    crownMat.color.setHex(isDay ? 0x2f7543 : 0x245536);
    crownMat.sheenColor.setHex(isDay ? 0x9de67c : trackDef.mood === 'ghati' ? 0xffa652 : 0x62b875);
    for (const rm of godRayMats) rm.opacity = isDay ? 0.06 : 0.085;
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
    if (waterShaderMat) waterShaderMat.uniforms.uTime.value += dt;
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
  const pos = []; const norm = []; const uv = []; const idx = [];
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
  const pos = []; const idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const top = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, -0.04);
    const bot = new THREE.Vector3(top.x, Math.min(top.y - 0.8, dropY), top.z);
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
  const pos = []; const uv = []; const idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const lo = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, yLow);
    const hi = f.pos.clone().addScaledVector(f.right, offset).addScaledVector(f.up, yHigh);
    pos.push(lo.x, lo.y, lo.z, hi.x, hi.y, hi.z);
    uv.push(i / SAMPLES, 0, i / SAMPLES, 1);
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
  const glowMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: isLandmark ? 1.85 : 2.2 });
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
  const bt = createBannerTexture(title, subtitle, accent, maxAnisotropy);
  const bm = new THREE.MeshStandardMaterial({ map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.88, roughness: 0.3 });
  nightEmissives.push({ mat: bm, dusk: 0.88, day: 0.22 });
  const bh = isLandmark ? 2.8 : 3.6;
  const header = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 5.8, bh, isLandmark ? 1.1 : 1.5), [trussMat, trussMat, trussMat, trussMat, bm, bm]);
  header.position.set(0, h - bh * 0.5, 0);
  g.add(header);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 0.2, 0.25), glowMat);
  bar.position.set(0, h - bh - 0.12, -0.58);
  g.add(bar);
  return g;
}

function buildTollOverpass(frame, maxAnisotropy, nightEmissives) {
  const g = new THREE.Group();
  g.position.copy(frame.pos);
  g.rotation.y = Math.atan2(frame.tan.x, frame.tan.z);
  const mat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.5 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff8c1a, emissiveIntensity: 2.0 });
  nightEmissives.push({ mat: glow, dusk: 2.0, day: 0.35 });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 14, 1.8, 12), mat);
  canopy.position.set(0, 10.6, 0);
  g.add(canopy);
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 10), mat);
    wall.position.set(sx * (HALF_ROAD + 4.4), 5.5, 0);
    g.add(wall);
  }
  const bt = createBannerTexture('BIJU TOLL PLAZA', 'FASTAG EXPRESSWAY LANES', '#ff8c1a', maxAnisotropy);
  const bm = new THREE.MeshStandardMaterial({ map: bt, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: 0.85 });
  nightEmissives.push({ mat: bm, dusk: 0.85, day: 0.2 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 8, 2.5, 0.4), bm);
  sign.position.set(0, 12.6, 5.8);
  g.add(sign);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 12, 0.22, 0.3), glow);
  strip.position.set(0, 9.6, 5.8);
  g.add(strip);
  return g;
}
