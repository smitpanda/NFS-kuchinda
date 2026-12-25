import * as THREE from 'three';
import { createContactShadowTexture } from './textures.js';

/**
 * Detailed sculpted NFS starter sports coupe (facing +Z in local model space).
 * Includes metallic clearcoat paint, tinted cabin, LED headlamps/taillights,
 * brake light bar, steering front pivots, spinning multi-spoke alloy wheels,
 * painted brake calipers, twin exhausts with NOS flames, and AO contact shadow.
 */
export function buildSportsCar() {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group(); // Receives pitch/roll suspension feel
  root.add(bodyTilt);

  // Materials
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48, // Midnight Crimson metallic
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.95,
  });

  const accentCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    metalness: 0.45,
    roughness: 0.42,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.35,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.88,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd4dae4,
    metalness: 0.92,
    roughness: 0.2,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.86,
    metalness: 0.06,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    roughness: 0.35,
    metalness: 0.3,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    emissive: 0xcbe8ff,
    emissiveIntensity: 3.4,
    roughness: 0.08,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a3c,
    emissive: 0xff1e32,
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b47,
    emissive: 0xff0d22,
    emissiveIntensity: 0.6,
    roughness: 0.12,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    metalness: 0.95,
    roughness: 0.15,
  });

  // Under-car soft contact AO shadow
  const aoTex = createContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.8),
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // ---------------- LOWER CHASSIS & SIDE SKIRTS ----------------
  const chassisBase = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 4.46), accentCarbonMat);
  chassisBase.position.set(0, 0.34, 0);
  chassisBase.castShadow = true;
  bodyTilt.add(chassisBase);

  // Front aero splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.56), accentCarbonMat);
  splitter.position.set(0, 0.23, 2.08);
  bodyTilt.add(splitter);

  // Rear diffuser with fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.34), accentCarbonMat);
  diffuser.position.set(0, 0.3, -2.14);
  bodyTilt.add(diffuser);
  for (const fx of [-0.55, -0.22, 0.22, 0.55]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.32), accentCarbonMat);
    fin.position.set(fx, 0.28, -2.22);
    bodyTilt.add(fin);
  }

  // ---------------- MAIN SCULPTED BODY ----------------
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.44, 4.28), paintMat);
  mainBody.position.set(0, 0.62, -0.02);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyTilt.add(mainBody);

  // Sloped muscular hood
  const hoodGeo = new THREE.BoxGeometry(1.78, 0.16, 1.55);
  const hood = new THREE.Mesh(hoodGeo, paintMat);
  hood.position.set(0, 0.84, 1.24);
  hood.rotation.x = 0.09;
  hood.castShadow = true;
  bodyTilt.add(hood);

  // Center hood power bulge
  const bulge = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 1.15), accentCarbonMat);
  bulge.position.set(0, 0.90, 1.2);
  bulge.rotation.x = 0.09;
  bodyTilt.add(bulge);

  // Flared front & rear wheel arches (widebody stance!)
  const archGeo = new THREE.BoxGeometry(0.18, 0.38, 1.06);
  for (const sx of [-1, 1]) {
    for (const sz of [1.34, -1.34]) {
      const arch = new THREE.Mesh(archGeo, paintMat);
      arch.position.set(sx * 1.03, 0.62, sz);
      arch.castShadow = true;
      bodyTilt.add(arch);
    }
    // Sculpted side intake trim
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.82), accentCarbonMat);
    intake.position.set(sx * 1.01, 0.58, -0.35);
    bodyTilt.add(intake);
  }

  // Front nose bevel
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 0.32), paintMat);
  nose.position.set(0, 0.53, 2.16);
  nose.rotation.x = 0.2;
  bodyTilt.add(nose);

  // Front grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.1), accentCarbonMat);
  grille.position.set(0, 0.42, 2.26);
  bodyTilt.add(grille);

  // ---------------- TINTED GLASS CABIN & FASTBACK ----------------
  const cabinGroup = new THREE.Group();
  cabinGroup.position.set(0, 0.96, -0.22);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 1.55), paintMat);
  roof.position.set(0, 0.22, -0.05);
  roof.castShadow = true;
  cabinGroup.add(roof);

  // Windshield (sloped)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.98), glassMat);
  windshield.position.set(0, 0.12, 0.94);
  windshield.rotation.x = 0.48;
  cabinGroup.add(windshield);

  // Fastback rear glass
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 1.15), glassMat);
  rearGlass.position.set(0, 0.13, -1.04);
  rearGlass.rotation.x = -0.38;
  cabinGroup.add(rearGlass);

  // Side windows
  const sideWinGeo = new THREE.BoxGeometry(0.06, 0.32, 1.52);
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(sideWinGeo, glassMat);
    win.position.set(sx * 0.74, 0.18, -0.06);
    win.rotation.z = -sx * 0.18;
    cabinGroup.add(win);

    // Side wing mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.16), paintMat);
    mirror.position.set(sx * 1.02, 0.02, 0.72);
    cabinGroup.add(mirror);
  }
  bodyTilt.add(cabinGroup);

  // ---------------- GT REAR WING SPOILER ----------------
  const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.07, 0.36), accentCarbonMat);
  wingDeck.position.set(0, 1.18, -2.04);
  wingDeck.rotation.x = 0.08;
  wingDeck.castShadow = true;
  bodyTilt.add(wingDeck);
  for (const sx of [-0.98, 0.98]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.46), paintMat);
    endplate.position.set(sx, 1.16, -2.04);
    bodyTilt.add(endplate);
  }
  for (const sx of [-0.56, 0.56]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.18), accentCarbonMat);
    strut.position.set(sx, 1.0, -1.96);
    bodyTilt.add(strut);
  }

  // ---------------- LED HEADLAMPS, DRLs, TAILLIGHTS & BRAKE BAR ----------------
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.14), headlightMat);
    hl.position.set(sx * 0.72, 0.66, 2.21);
    hl.rotation.y = sx * 0.14;
    bodyTilt.add(hl);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.06), drlMat);
    drl.position.set(sx * 0.72, 0.59, 2.26);
    bodyTilt.add(drl);

    // Signature NFS wrap-around taillights
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.08), tailLightMat);
    tl.position.set(sx * 0.68, 0.68, -2.16);
    bodyTilt.add(tl);
  }

  // Center brake light bar across rear deck
  const centerBrake = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.06), brakeLightMat);
  centerBrake.position.set(0, 0.76, -2.17);
  bodyTilt.add(centerBrake);

  // Subtle underglow cyan bar? Keep classy & conservative (just tiny rear diffuser glow)
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.14, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  plate.position.set(0, 0.54, -2.18);
  bodyTilt.add(plate);

  // ---------------- TWIN EXHAUST TIPS + NOS FLAME CONES ----------------
  const exhaustTips = [];
  const nosFlames = [];
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x00d9ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const sx of [-0.46, -0.30, 0.30, 0.46]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), chromeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(sx, 0.31, -2.24);
    bodyTilt.add(tip);
    exhaustTips.push(tip);

    // Outer cyan-blue NOS flame cone
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 1.35, 10), flameOuterMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(sx, 0.31, -2.92);
    cone.visible = false;
    bodyTilt.add(cone);

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.72, 8), flameInnerMat);
    core.rotation.x = -Math.PI / 2;
    core.position.set(sx, 0.31, -2.62);
    core.visible = false;
    bodyTilt.add(core);

    nosFlames.push(cone, core);
  }

  // Real dynamic headlight beams + taillight bounce
  const headSpotL = new THREE.SpotLight(0xe6f4ff, 65, 95, 0.52, 0.65, 1.3);
  headSpotL.position.set(-0.68, 0.72, 2.2);
  headSpotL.target.position.set(-0.5, -0.6, 26);
  bodyTilt.add(headSpotL, headSpotL.target);

  const headSpotR = new THREE.SpotLight(0xe6f4ff, 65, 95, 0.52, 0.65, 1.3);
  headSpotR.position.set(0.68, 0.72, 2.2);
  headSpotR.target.position.set(0.5, -0.6, 26);
  bodyTilt.add(headSpotR, headSpotR.target);

  const tailGlow = new THREE.PointLight(0xff1e32, 2.4, 13, 1.8);
  tailGlow.position.set(0, 0.50, -3.0);
  bodyTilt.add(tailGlow);

  // ---------------- SPINNING MULTI-SPOKE ALLOY WHEELS ----------------
  const wheelPositions = [
    { x: -1.04, y: 0.37, z: 1.34, isFront: true },
    { x: 1.04, y: 0.37, z: 1.34, isFront: true },
    { x: -1.06, y: 0.37, z: -1.34, isFront: false },
    { x: 1.06, y: 0.37, z: -1.34, isFront: false },
  ];

  const wheels = [];
  const frontPivots = [];
  const tireRadius = 0.37;
  const tireWidth = 0.28;

  for (const wp of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wp.x, wp.y, wp.z);
    root.add(steerPivot);

    // Non-spinning brake caliper
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.14), caliperMat);
    caliper.position.set(wp.x < 0 ? 0.08 : -0.08, 0.06, -0.15);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    // Tire
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    // Alloy rim barrel
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, tireWidth + 0.02, 18), alloyMat);
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(rim);

    // Brake disc rotor inside rim
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, tireWidth - 0.1, 14), chromeMat);
    rotor.rotation.z = Math.PI / 2;
    spinGroup.add(rotor);

    // 5-spoke split alloy design
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.21, 0.045), alloyMat);
      const outX = wp.x < 0 ? -0.135 : 0.135;
      spoke.position.set(outX, Math.cos(ang) * 0.11, Math.sin(ang) * 0.11);
      spoke.rotation.x = ang;
      spinGroup.add(spoke);
    }

    // Center lock nut
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, tireWidth + 0.05, 10), paintMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    wheels.push(spinGroup);
    if (wp.isFront) frontPivots.push(steerPivot);
  }

  let wheelAngle = 0;

  function updateVisuals({ speed, steerAngle, isBraking, isNos, pitch, roll, dt, isDay }) {
    // Spin wheels proportionally to linear speed
    wheelAngle += (speed / tireRadius) * dt;
    for (const w of wheels) w.rotation.x = wheelAngle;

    // Steer front wheel pivots
    for (const p of frontPivots) p.rotation.y = steerAngle;

    // Dynamic chassis body roll & squat/dive
    bodyTilt.rotation.x = THREE.MathUtils.lerp(bodyTilt.rotation.x, pitch, 1 - Math.exp(-12 * dt));
    bodyTilt.rotation.z = THREE.MathUtils.lerp(bodyTilt.rotation.z, roll, 1 - Math.exp(-12 * dt));

    // Brake lights flare
    brakeLightMat.emissiveIntensity = isBraking ? 4.2 : 0.65;
    tailLightMat.emissiveIntensity = isBraking ? 3.8 : 1.9;
    tailGlow.intensity = isBraking ? 5.2 : isDay ? 0.8 : 2.4;

    // Headlight beam intensity adapts for Day/Dusk
    headSpotL.intensity = isDay ? 8 : 68;
    headSpotR.intensity = isDay ? 8 : 68;
    headlightMat.emissiveIntensity = isDay ? 1.2 : 3.4;

    // NOS flames flicker
    const flicker = 0.85 + Math.random() * 0.45;
    for (let i = 0; i < nosFlames.length; i++) {
      const f = nosFlames[i];
      f.visible = isNos;
      if (isNos) {
        const isCore = i % 2 === 1;
        f.scale.set(isCore ? 0.9 : 1.05, flicker * (isCore ? 1.0 : 1.25), isCore ? 0.9 : 1.05);
      }
    }
  }

  return {
    root,
    bodyTilt,
    updateVisuals,
    paintMat,
    exhaustWorldOffsets: [
      new THREE.Vector3(-0.38, 0.31, -2.3),
      new THREE.Vector3(0.38, 0.31, -2.3),
    ],
    rearWheelOffsets: [
      new THREE.Vector3(-1.06, 0.06, -1.34),
      new THREE.Vector3(1.06, 0.06, -1.34),
    ],
  };
}
