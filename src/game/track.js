import * as THREE from 'three';
import {
  createAsphaltTextures,
  createBannerTexture,
  createBuildingFacadeTexture,
  createChevronTexture,
  createCurbTexture,
  createGroundTexture,
  createGuardrailTexture,
  createStartLineTexture,
  createWaterBumpTexture,
} from './textures.js';

export const ROAD_WIDTH = 18.0; // 4 wide lanes @ 4.5m each
export const HALF_ROAD = ROAD_WIDTH * 0.5;
export const GUARDRAIL_OFFSET = HALF_ROAD + 1.05;
const SAMPLES = 720;

const CONTROL_POINTS = [
  // Shri Annapurna Straight (heading -Z)
  new THREE.Vector3(0, 0.0, 20),
  new THREE.Vector3(0, 0.0, -90),
  new THREE.Vector3(0, 0.0, -210),

  // Main Market Sweepers (wide flowing S-curves + Kuchinda Bus Stop)
  new THREE.Vector3(18, 0.4, -318),
  new THREE.Vector3(98, 1.4, -412),
  new THREE.Vector3(215, 2.4, -445),
  new THREE.Vector3(345, 2.8, -398),
  new THREE.Vector3(468, 3.8, -438),
  new THREE.Vector3(580, 6.2, -412),
  new THREE.Vector3(662, 8.1, -335),

  // Kharla River Bridge (flat elevated iconic straight along +Z at x=685)
  new THREE.Vector3(685, 8.6, -235),
  new THREE.Vector3(685, 8.6, -110),
  new THREE.Vector3(685, 8.6, 15),
  new THREE.Vector3(685, 8.6, 135),

  // Kuchinda Forest Hairpins (flowing dusk drift bends with glowing chevrons)
  new THREE.Vector3(668, 7.0, 248),
  new THREE.Vector3(605, 4.4, 342),
  new THREE.Vector3(498, 3.2, 368),
  new THREE.Vector3(412, 4.6, 286),
  new THREE.Vector3(315, 6.0, 260),
  new THREE.Vector3(236, 4.6, 358),
  new THREE.Vector3(148, 2.0, 430),
  new THREE.Vector3(52, 0.4, 392),

  // Biju Expressway Drag Straight (250+ KM/H NOS pull back to Finish Line)
  new THREE.Vector3(8, 0.0, 305),
  new THREE.Vector3(0, 0.0, 195),
  new THREE.Vector3(0, 0.0, 105),
];

export const SECTORS = [
  { start: 0.0, end: 0.14, name: 'SHRI ANNAPURNA STRAIGHT' },
  { start: 0.14, end: 0.37, name: 'MAIN MARKET SWEEPERS' },
  { start: 0.37, end: 0.54, name: 'KHARLA RIVER BRIDGE' },
  { start: 0.54, end: 0.80, name: 'KUCHINDA FOREST HAIRPINS' },
  { start: 0.80, end: 0.97, name: 'BIJU EXPRESSWAY' },
  { start: 0.97, end: 1.01, name: 'SHRI ANNAPURNA STRAIGHT' },
];

export function getSectorName(t) {
  const u = ((t % 1) + 1) % 1;
  for (const s of SECTORS) {
    if (u >= s.start && u < s.end) return s.name;
  }
  return SECTORS[0].name;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds closed-loop track frames (position, tangent, right, up, curvature, bankAngle)
 * and generates all meshes for the circuit.
 */
export function buildTrack(maxAnisotropy = 8) {
  const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS, true, 'catmullrom', 0.48);
  const totalLength = curve.getLength();

  // First pass: uniform arc-length positions, tangents, horizontal curvature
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
    // Positive = turning right, negative = turning left
    rawCurvatures[i] = dTan.dot(rightFlat) / (4 * (totalLength / SAMPLES));
  }

  // Smooth curvature & compute subtle banking angle (up to ~6.5 degrees on fast turns)
  const bankAngles = new Float32Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    let sum = 0;
    const win = 5;
    for (let k = -win; k <= win; k++) {
      sum += rawCurvatures[(i + k + SAMPLES) % SAMPLES];
    }
    const avgCurv = sum / (win * 2 + 1);
    // Keep Shri Annapurna Straight & Kharla River Bridge nearly dead flat
    const t = i / SAMPLES;
    const isBridge = t > 0.39 && t < 0.52;
    const rawBank = isBridge ? 0 : THREE.MathUtils.clamp(avgCurv * 14.0, -0.125, 0.125);
    bankAngles[i] = rawBank;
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
  const nightEmissives = []; // Materials modulated for Dusk vs Day toggle
  const animatedTextures = [];
  const lampPoints = []; // Positions of streetlamps for subtle lighting accents

  // ---------------- 1. ROAD SURFACE MESH ----------------
  const asphaltTex = createAsphaltTextures(maxAnisotropy);
  const vRepeat = totalLength / 18.0; // Crisp lane dash scale
  asphaltTex.map.repeat.set(1, vRepeat);
  asphaltTex.roughnessMap.repeat.set(1, vRepeat);
  asphaltTex.bumpMap.repeat.set(1, vRepeat);

  const roadPos = [];
  const roadNorm = [];
  const roadUv = [];
  const roadIdx = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const f = frames[i % SAMPLES];
    const v = (i / SAMPLES) * 1.0; // Texture repeat handles tiling
    const leftEdge = f.pos.clone().addScaledVector(f.right, -HALF_ROAD);
    const rightEdge = f.pos.clone().addScaledVector(f.right, HALF_ROAD);

    roadPos.push(leftEdge.x, leftEdge.y, leftEdge.z);
    roadPos.push(rightEdge.x, rightEdge.y, rightEdge.z);
    roadNorm.push(f.up.x, f.up.y, f.up.z);
    roadNorm.push(f.up.x, f.up.y, f.up.z);
    roadUv.push(0, v);
    roadUv.push(1, v);

    if (i < SAMPLES) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      roadIdx.push(a, b, c);
      roadIdx.push(b, d, c);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.85,
    metalness: 0.14,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // ---------------- 2. SHOULDERS, DECK EMBANKMENT & RUMBLE CURBS ----------------
  const shoulderGeo = buildRibbonGeometry(frames, -HALF_ROAD - 1.7, -HALF_ROAD, -0.02, 0.0);
  const shoulderGeoR = buildRibbonGeometry(frames, HALF_ROAD, HALF_ROAD + 1.7, 0.0, -0.02);
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f38,
    roughness: 0.92,
    metalness: 0.08,
  });
  const shL = new THREE.Mesh(shoulderGeo, shoulderMat);
  const shR = new THREE.Mesh(shoulderGeoR, shoulderMat);
  shL.receiveShadow = true;
  shR.receiveShadow = true;
  group.add(shL, shR);

  // Solid underside embankment walls so road never floats over low terrain
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.95,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const skirtL = new THREE.Mesh(buildSkirtGeometry(frames, -HALF_ROAD - 1.65, -2.5), skirtMat);
  const skirtR = new THREE.Mesh(buildSkirtGeometry(frames, HALF_ROAD + 1.65, -2.5), skirtMat);
  group.add(skirtL, skirtR);

  // Red/white rumble curbs on corners & straights for crisp apex reading
  const curbTex = createCurbTexture(maxAnisotropy);
  curbTex.repeat.set(1, totalLength / 7.5);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const curbL = new THREE.Mesh(buildRibbonGeometry(frames, -HALF_ROAD - 0.82, -HALF_ROAD - 0.02, 0.08, 0.015), curbMat);
  const curbR = new THREE.Mesh(buildRibbonGeometry(frames, HALF_ROAD + 0.02, HALF_ROAD + 0.82, 0.015, 0.08), curbMat);
  curbL.receiveShadow = true;
  curbR.receiveShadow = true;
  group.add(curbL, curbR);

  // ---------------- 3. GALVANIZED STEEL GUARDRAILS + POSTS ----------------
  const railTex = createGuardrailTexture(maxAnisotropy);
  railTex.repeat.set(totalLength / 6.0, 1);
  const railMat = new THREE.MeshStandardMaterial({
    map: railTex,
    roughness: 0.36,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(buildVerticalStrip(frames, -GUARDRAIL_OFFSET, 0.28, 0.86), railMat));
  group.add(new THREE.Mesh(buildVerticalStrip(frames, GUARDRAIL_OFFSET, 0.28, 0.86), railMat));

  // Instanced guardrail steel posts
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

  // ---------------- 4. START / FINISH LINE + SHRI ANNAPURNA GANTRY ----------------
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

  // Grid boxes behind start line
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 });
  for (let g = 0; g < 6; g++) {
    const gf = frames[(SAMPLES - 3 - g * 3) % SAMPLES];
    const laneOffset = g % 2 === 0 ? -3.4 : 3.4;
    const boxPos = gf.pos.clone().addScaledVector(gf.right, laneOffset).addScaledVector(gf.up, 0.03);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.35), gridMat);
    bar.position.copy(boxPos);
    bar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gf.right, gf.tan, gf.up));
    group.add(bar);
  }

  // Grand Shri Annapurna Overhead Gantry
  const gantry = buildGantry(startFrame, 'NFS: KUCHINDA', 'SHRI ANNAPURNA START / FINISH', '#00e5ff', maxAnisotropy, nightEmissives);
  group.add(gantry);

  // ---------------- 5. KHARLA RIVER BRIDGE & ANIMATED WATER ----------------
  const waterBump = createWaterBumpTexture(maxAnisotropy);
  animatedTextures.push(waterBump);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x061522,
    roughness: 0.16,
    metalness: 0.85,
    bumpMap: waterBump,
    bumpScale: 0.25,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 320), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(685, -1.2, -55);
  group.add(waterMesh);

  // Cable-stayed bridge pylons along Kharla River Bridge
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.55, metalness: 0.25 });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 });
  const bridgeLightMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  nightEmissives.push({ mat: bridgeLightMat, dusk: 1.9, day: 0.35 });

  for (const bz of [-165, 45]) {
    const pylonGroup = new THREE.Group();
    pylonGroup.position.set(685, 8.6, bz);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.8, 38, 2.2), pylonMat);
      col.position.set(side * (HALF_ROAD + 2.4), 17, 0);
      col.castShadow = true;
      pylonGroup.add(col);

      // Glowing vertical neon strip facing the road
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 34, 0.32), bridgeLightMat);
      strip.position.set(side * (HALF_ROAD + 1.4), 17, 0);
      pylonGroup.add(strip);

      // Bridge concrete pier below deck
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, 3.6), pylonMat);
      pier.position.set(side * (HALF_ROAD + 1.8), -5.8, 0);
      pylonGroup.add(pier);

      // Stay cables fanning down to deck edge
      for (const dz of [-42, -30, -18, 18, 30, 42]) {
        const start = new THREE.Vector3(side * (HALF_ROAD + 2.2), 34, 0);
        const end = new THREE.Vector3(side * (HALF_ROAD + 1.15), 0.8, dz);
        const dir = new THREE.Vector3().subVectors(end, start);
        const len = dir.length();
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 5), cableMat);
        cable.position.copy(start).addScaledVector(dir, 0.5);
        cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        pylonGroup.add(cable);
      }
    }
    // Cross beam high above road (plenty of headroom)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 6.6, 1.8, 2.2), pylonMat);
    beam.position.set(0, 29, 0);
    pylonGroup.add(beam);

    // Bridge entrance marker bar
    const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 0.32, 0.45), bridgeLightMat);
    bridgeBar.position.set(0, 28.1, 0);
    pylonGroup.add(bridgeBar);
    group.add(pylonGroup);
  }

  // ---------------- 6. KUCHINDA BUS STOP BAY (Main Market) ----------------
  const busFrame = frames[Math.floor(SAMPLES * 0.24)];
  const busGroup = new THREE.Group();
  busGroup.position.copy(busFrame.pos).addScaledVector(busFrame.right, -(HALF_ROAD + 6.2));
  const busYaw = Math.atan2(busFrame.tan.x, busFrame.tan.z);
  busGroup.rotation.y = busYaw;
  const shelterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const busCanopy = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 16), shelterMat);
  busCanopy.position.set(0, 3.8, 0);
  busGroup.add(busCanopy);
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

  // ---------------- 7. STREETLIGHTS (Instanced Poles + Glowing Bulbs) ----------------
  const poleStep = 9;
  const lampPoles = [];
  for (let i = 0; i < SAMPLES; i += poleStep) {
    const f = frames[i];
    const t = f.t;
    const isExpressway = t > 0.80 || t < 0.14;
    const isBridge = t > 0.39 && t < 0.52;
    const sides = isExpressway || isBridge ? [-1, 1] : [i % (poleStep * 2) === 0 ? -1 : 1];
    for (const side of sides) {
      lampPoles.push({ f, side, t });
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

    const armPos = base.clone().add(new THREE.Vector3(0, 8.05, 0)).addScaledVector(f.right, -side * 1.15);
    dummy.position.copy(armPos);
    dummy.updateMatrix();
    armsInst.setMatrixAt(idx, dummy.matrix);

    const bulbPos = base.clone().add(new THREE.Vector3(0, 7.95, 0)).addScaledVector(f.right, -side * 1.9);
    dummy.position.copy(bulbPos);
    dummy.updateMatrix();
    bulbsInst.setMatrixAt(idx, dummy.matrix);

    if (idx % 3 === 0) {
      lampPoints.push(bulbPos.clone());
    }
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
    emissiveIntensity: 1.9,
    roughness: 0.35,
  });
  nightEmissives.push({ mat: chevronMat, dusk: 1.9, day: 0.45 });
  const chevronGeo = new THREE.BoxGeometry(2.3, 1.5, 0.14);

  for (let i = 0; i < SAMPLES; i += 4) {
    const f = frames[i];
    if (Math.abs(f.curvature) > 0.0042) {
      // Place on outer edge of turn facing oncoming car
      const outerSide = f.curvature > 0 ? -1 : 1;
      const cPos = f.pos.clone().addScaledVector(f.right, outerSide * (GUARDRAIL_OFFSET + 0.55)).add(new THREE.Vector3(0, 1.85, 0));
      const sign = new THREE.Mesh(chevronGeo, chevronMat);
      sign.position.copy(cPos);
      // Face back towards approaching traffic
      const lookTarget = f.pos.clone().addScaledVector(f.tan, -18).add(new THREE.Vector3(0, 1.85, 0));
      sign.lookAt(lookTarget);
      if (f.curvature < 0) {
        // Mirror chevron so arrow points left
        sign.scale.x = -1;
      }
      group.add(sign);

      // Thin chevron post
      const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 5), poleMat);
      cPost.position.copy(cPos).sub(new THREE.Vector3(0, 1.1, 0));
      group.add(cPost);
    }
  }

  // ---------------- 9. SURROUNDING TERRAIN, ROADSIDE BUILDINGS & FOREST ----------------
  const groundTex = createGroundTexture(maxAnisotropy);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.96,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(320, -1.8, -20);
  ground.receiveShadow = true;
  group.add(ground);

  // Roadside Kuchinda buildings (Main Market Sweepers & Shri Annapurna Straight)
  const rand = seededRand(202612);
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
  const buildingBoxes = [];
  for (let i = 0; i < SAMPLES; i += 7) {
    const f = frames[i];
    const t = f.t;
    const isMarket = t > 0.13 && t < 0.36;
    const isStart = t < 0.11 || t > 0.92;
    if (!isMarket && !isStart) continue;

    for (const side of [-1, 1]) {
      if (isMarket && side === -1 && t > 0.22 && t < 0.26) continue; // Keep Bus Stop bay clear
      if (rand() < 0.22) continue;
      const dist = HALF_ROAD + 16 + rand() * 14;
      const bp = f.pos.clone().addScaledVector(f.right, side * dist);
      // Avoid encroaching on other track segments
      if (isTooCloseToTrack(bp, frames, HALF_ROAD + 10, i)) continue;

      const w = 10 + rand() * 12;
      const d = 10 + rand() * 14;
      const h = isStart ? 13 + rand() * 24 : 9 + rand() * 16;
      const mat = facadeMats[Math.floor(rand() * facadeMats.length)];
      const bGroup = new THREE.Group();
      bGroup.position.set(bp.x, bp.y - 1.5, bp.z);
      bGroup.rotation.y = Math.atan2(f.tan.x, f.tan.z);

      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mat, mat, roofMat, roofMat, mat, mat]);
      bMesh.position.y = h * 0.5;
      bGroup.add(bMesh);

      // Subtle architectural roof cornice / parapet rim
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.85, 0.75, d + 0.85), roofMat);
      cornice.position.y = h + 0.28;
      bGroup.add(cornice);

      // Recessed upper rooftop mechanical penthouse / HVAC silhouette
      if (rand() > 0.35) {
        const pw = w * (0.35 + rand() * 0.25);
        const pd = d * (0.35 + rand() * 0.25);
        const ph = 1.6 + rand() * 2.2;
        const pent = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), roofMat);
        pent.position.set((rand() - 0.5) * (w - pw) * 0.5, h + 0.65 + ph * 0.5, (rand() - 0.5) * (d - pd) * 0.5);
        bGroup.add(pent);
      }

      // Ground-floor awning ledge breaking up flat vertical silhouette
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.28, d + 1.1), roofMat);
      awning.position.y = 3.6;
      bGroup.add(awning);

      group.add(bGroup);
      buildingBoxes.push(bGroup);
    }
  }

  // Forest layered pine/sal trees around Kuchinda Forest Hairpins & outer countryside
  const treePositions = [];
  for (let i = 0; i < SAMPLES; i += 3) {
    const f = frames[i];
    const t = f.t;
    const isBridge = t > 0.38 && t < 0.54;
    if (isBridge) continue;
    const isForest = t > 0.54 && t < 0.82;
    const density = isForest ? 3 : 1;
    for (let k = 0; k < density; k++) {
      const side = rand() > 0.5 ? 1 : -1;
      const dist = HALF_ROAD + 10 + rand() * (isForest ? 42 : 55);
      const tp = f.pos.clone().addScaledVector(f.right, side * dist);
      if (isTooCloseToTrack(tp, frames, HALF_ROAD + 7.5, i)) continue;
      // Avoid Kharla River channel
      if (tp.x > 460 && tp.x < 910 && tp.z > -205 && tp.z < 95) continue;
      treePositions.push({
        x: tp.x,
        y: Math.max(-1.6, tp.y - 1.0),
        z: tp.z,
        s: 0.85 + rand() * 1.15,
      });
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.2, 5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 });
  const crownGeo1 = new THREE.ConeGeometry(3.2, 7.2, 7);
  const crownGeo2 = new THREE.ConeGeometry(2.3, 5.8, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x163322, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns1 = new THREE.InstancedMesh(crownGeo1, crownMat, treePositions.length);
  const crowns2 = new THREE.InstancedMesh(crownGeo2, crownMat, treePositions.length);

  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y + 2.0 * tp.s, tp.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, tp.y + 6.0 * tp.s, tp.z);
    dummy.updateMatrix();
    crowns1.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, tp.y + 9.2 * tp.s, tp.z);
    dummy.updateMatrix();
    crowns2.setMatrixAt(idx, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns1.instanceMatrix.needsUpdate = true;
  crowns2.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns1, crowns2);

  // ---------------- 10. FAST NEAREST-FRAME QUERY ----------------
  const tempDiff = new THREE.Vector3();
  let lastHint = 0;

  function queryNearest(pos, hintIndex = lastHint) {
    // Search local window first (super fast for continuous driving)
    let bestIdx = hintIndex;
    let bestDistSq = Infinity;
    const win = 28;
    for (let k = -win; k <= win; k++) {
      const idx = (hintIndex + k + SAMPLES) % SAMPLES;
      const fp = frames[idx].pos;
      const dx = pos.x - fp.x;
      const dz = pos.z - fp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }

    // Fallback global scan if car jumped or teleported
    if (bestDistSq > 1600) {
      for (let idx = 0; idx < SAMPLES; idx++) {
        const fp = frames[idx].pos;
        const dx = pos.x - fp.x;
        const dz = pos.z - fp.z;
        const dSq = dx * dx + dz * dz;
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

    // Smoothly interpolate position, right, up, tan for ZERO seam bumps!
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
      sector: getSectorName(tNorm),
    };
  }

  // Minimap normalized 2D polyline points
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLES; i += 4) {
    const p = frames[i].pos;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 30;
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
    waterMat.color.setHex(isDay ? 0x0e4f6e : 0x061522);
    waterMat.roughness = isDay ? 0.22 : 0.14;
    crownMat.color.setHex(isDay ? 0x265c36 : 0x163322);
  }

  function update(dt) {
    waterBump.offset.y += dt * 0.035;
    waterBump.offset.x += dt * 0.012;
  }

  return {
    group,
    frames,
    totalLength,
    startFrame,
    lampPoints,
    minimapPoints,
    worldToMinimap,
    queryNearest,
    setTimeOfDay,
    update,
    roadMat,
    waterMat,
    groundMat,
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

function buildGantry(frame, title, subtitle, accent, maxAnisotropy, nightEmissives) {
  const g = new THREE.Group();
  g.position.copy(frame.pos);
  g.rotation.y = Math.atan2(frame.tan.x, frame.tan.z);

  const trussMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  nightEmissives.push({ mat: glowMat, dusk: 2.2, day: 0.4 });

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11.2, 1.3), trussMat);
    leg.position.set(side * (HALF_ROAD + 2.4), 5.6, 0);
    leg.castShadow = true;
    g.add(leg);

    const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 9.6, 0.2), glowMat);
    accentStrip.position.set(side * (HALF_ROAD + 1.8), 5.2, -0.68);
    g.add(accentStrip);
  }

  const bannerTex = createBannerTexture(title, subtitle, accent, maxAnisotropy);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    emissive: 0xffffff,
    emissiveMap: bannerTex,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  nightEmissives.push({ mat: bannerMat, dusk: 0.85, day: 0.2 });

  const header = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 5.8, 3.6, 1.5), [
    trussMat, trussMat, trussMat, trussMat, bannerMat, bannerMat,
  ]);
  header.position.set(0, 9.4, 0);
  g.add(header);

  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 0.2, 0.25), glowMat);
  lightBar.position.set(0, 7.55, -0.68);
  g.add(lightBar);

  return g;
}

function isTooCloseToTrack(pt, frames, minDist, skipIdx) {
  const minSq = minDist * minDist;
  for (let i = 0; i < SAMPLES; i += 4) {
    if (Math.abs(i - skipIdx) < 12) continue;
    const fp = frames[i].pos;
    const dx = pt.x - fp.x;
    const dz = pt.z - fp.z;
    if (dx * dx + dz * dz < minSq) return true;
  }
  return false;
}
