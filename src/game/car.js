import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createContactShadowTexture,
  createHeatHazeTexture,
  createMetallicFlakeNormalMap,
} from './textures.js';
import { VEHICLES } from './vehicles.js';

const gltfLoader = new GLTFLoader();
let sharedFlakeNormal = null;
let sharedHeatHazeTex = null;

function getFlakeNormal() {
  if (!sharedFlakeNormal) sharedFlakeNormal = createMetallicFlakeNormalMap();
  return sharedFlakeNormal;
}

function getHeatHazeTex() {
  if (!sharedHeatHazeTex) sharedHeatHazeTex = createHeatHazeTexture();
  return sharedHeatHazeTex;
}

/**
 * Helper: extrudes a 2D side-profile THREE.Shape into a smooth beveled 3D hull
 * centered across X (width) with nose pointing toward +Z.
 */
function extrudeSideProfile(shape, width, bevelThickness = 0.09, bevelSize = 0.06, bevelSegments = 4) {
  const depth = Math.max(0.2, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 16,
  });
  // Center extruded Z, then rotate so 2D +X maps to +Z (forward)
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the main contoured lower body hull silhouette for a vehicle class.
 */
function buildLowerBodyGeometry(v) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const yBase = d.groundClearance;
  const tireTop = d.wheelRadius * 2.0;
  // Ensure sculpted fender beltline ALWAYS clears the top of the tires smoothly (zero open-wheel poke!)
  const belt = Math.max(yBase + d.bodyHeight, tireTop + (v.class === 'supercar' ? 0.04 : 0.08));
  const noseH = Math.max(
    yBase + d.bodyHeight * (v.class === 'suv' ? 0.78 : v.class === 'supercar' ? 0.52 : 0.65),
    v.class === 'supercar' ? d.wheelRadius * 1.18 : d.wheelRadius * 1.38
  );
  const tailH = belt + (v.class === 'suv' || v.class === 'hatch' ? 0.04 : 0.08);
  const frontAxle = d.wheelbaseHalf;

  const s = new THREE.Shape();
  // Bottom rear diffuser edge -> full rear bumper sweep
  s.moveTo(-hL + 0.12, yBase + (v.class === 'supercar' ? 0.10 : 0.06));
  s.quadraticCurveTo(-hL - 0.03, yBase + 0.24, -hL + 0.02, tailH - 0.08);
  s.quadraticCurveTo(-hL + 0.10, tailH + 0.03, -hL + 0.32, tailH);

  // Sculpted shoulder beltline arching cleanly OVER both rear AND front wheel wells!
  s.bezierCurveTo(
    -hL * 0.35, tailH + 0.03,
    0.0, belt + 0.03,
    frontAxle + 0.18, belt - 0.01
  );
  // Sloped hood cresting neatly OVER front axle, then diving to aggressive front bumper lip
  s.bezierCurveTo(
    frontAxle + 0.42, belt - 0.08,
    hL - 0.22, noseH + 0.14,
    hL - 0.02, noseH
  );
  s.quadraticCurveTo(hL + 0.06, noseH * 0.55, hL - 0.08, yBase + 0.03);
  s.lineTo(-hL + 0.12, yBase + (v.class === 'supercar' ? 0.10 : 0.06));

  const bevel = v.class === 'supercar' ? 0.08 : 0.075;
  return extrudeSideProfile(s, d.width * 1.01, bevel, 0.045, 4);
}

/**
 * Builds the tapered, sleekly curved upper greenhouse / cabin silhouette.
 */
function buildCabinGeometry(v) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const belt = d.groundClearance + d.bodyHeight;
  const y0 = belt - 0.06;
  const topY = belt + d.cabinHeight;

  const frontBase = Math.min(hL - 0.92, d.cabinZ + d.cabinLen * 0.52);
  const rearBase = Math.max(-hL + 0.18, d.cabinZ - d.cabinLen * 0.58);

  const s = new THREE.Shape();
  s.moveTo(rearBase, y0);

  if (v.class === 'suv') {
    const rearTopX = rearBase + (v.id === 'tata-safari' ? 0.28 : 0.18);
    s.lineTo(rearTopX, topY - 0.05);
    s.quadraticCurveTo(rearTopX + 0.18, topY + 0.02, rearTopX + 0.45, topY + 0.02);
    s.lineTo(frontBase - 0.62, topY + 0.01);
    s.quadraticCurveTo(frontBase - 0.42, topY - 0.02, frontBase - 0.28, topY - 0.12);
    s.lineTo(frontBase, y0);
  } else if (v.class === 'ev_suv') {
    s.bezierCurveTo(rearBase + 0.24, topY - 0.08, rearBase + 0.58, topY + 0.03, d.cabinZ, topY + 0.03);
    s.bezierCurveTo(frontBase - 0.62, topY + 0.02, frontBase - 0.38, topY - 0.14, frontBase, y0);
  } else if (v.class === 'hatch') {
    s.lineTo(rearBase + 0.22, topY - 0.04);
    s.quadraticCurveTo(rearBase + 0.42, topY + 0.02, d.cabinZ - 0.1, topY + 0.02);
    s.lineTo(frontBase - 0.55, topY);
    s.quadraticCurveTo(frontBase - 0.36, topY - 0.04, frontBase, y0);
  } else {
    s.bezierCurveTo(
      rearBase + 0.35, belt + d.cabinHeight * 0.66,
      rearBase + 0.68, topY + 0.03,
      d.cabinZ + 0.08, topY + 0.03
    );
    s.bezierCurveTo(
      frontBase - 0.48, topY + 0.02,
      frontBase - 0.28, belt + d.cabinHeight * 0.48,
      frontBase, y0
    );
  }
  s.closePath();

  const cabWidth = d.width * (v.class === 'supercar' ? 0.72 : v.class === 'suv' || v.class === 'hatch' ? 0.80 : 0.76);
  return extrudeSideProfile(s, cabWidth, 0.10, 0.05, 4);
}

/**
 * Builds sculpted glass shell hugging the cabin slightly wider/inset on sides.
 */
function buildGlassShell(v) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const belt = d.groundClearance + d.bodyHeight;
  const y0 = belt + 0.01;
  const topY = belt + d.cabinHeight - 0.05;

  const frontBase = Math.min(hL - 0.90, d.cabinZ + d.cabinLen * 0.50);
  const rearBase = Math.max(-hL + 0.22, d.cabinZ - d.cabinLen * 0.54);

  const s = new THREE.Shape();
  s.moveTo(rearBase + 0.08, y0);
  if (v.class === 'suv') {
    s.lineTo(rearBase + 0.26, topY);
    s.lineTo(frontBase - 0.55, topY);
    s.lineTo(frontBase - 0.04, y0);
  } else if (v.class === 'hatch') {
    s.lineTo(rearBase + 0.24, topY);
    s.lineTo(frontBase - 0.48, topY);
    s.lineTo(frontBase - 0.04, y0);
  } else {
    s.bezierCurveTo(rearBase + 0.36, topY - 0.03, rearBase + 0.68, topY + 0.01, d.cabinZ + 0.05, topY + 0.01);
    s.bezierCurveTo(frontBase - 0.46, topY, frontBase - 0.24, y0 + d.cabinHeight * 0.42, frontBase - 0.02, y0);
  }
  s.closePath();

  const glassWidth = d.width * (v.class === 'supercar' ? 0.745 : v.class === 'suv' || v.class === 'hatch' ? 0.825 : 0.785);
  return extrudeSideProfile(s, glassWidth, 0.05, 0.02, 3);
}

/**
 * Adds distinct headlight LED signatures on front fascia.
 */
function addHeadlights(group, v, headlightMat, drlMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const yBase = d.groundClearance;
  const noseH = yBase + d.bodyHeight * (v.class === 'suv' ? 0.76 : v.class === 'supercar' ? 0.48 : 0.62);
  const fz = hL - 0.05;
  const spread = d.width * 0.35;

  if (d.headlightType === 'light_bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.82, 0.05, 0.08), drlMat);
    bar.position.set(0, noseH + 0.08, fz - 0.02);
    group.add(bar);
    for (const sx of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.12), headlightMat);
      pod.position.set(sx * spread, noseH - 0.06, fz - 0.01);
      group.add(pod);
    }
    return;
  }

  if (d.headlightType === 'v_wing') {
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.38, 0.045, 0.08), drlMat);
      wing.position.set(sx * d.width * 0.22, noseH + 0.06, fz);
      wing.rotation.z = sx * 0.16;
      wing.rotation.y = sx * 0.12;
      group.add(wing);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.10, 0.10), headlightMat);
      pod.position.set(sx * spread, noseH - 0.05, fz - 0.01);
      group.add(pod);
    }
    return;
  }

  if (d.headlightType === 'y_blade') {
    for (const sx of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.10), drlMat);
      blade.position.set(sx * spread, noseH + 0.04, fz - 0.06);
      blade.rotation.y = sx * 0.28;
      blade.rotation.z = -sx * 0.18;
      group.add(blade);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.08), headlightMat);
      leg.position.set(sx * (spread - 0.14), noseH - 0.03, fz - 0.02);
      leg.rotation.z = sx * 0.65;
      group.add(leg);
    }
    return;
  }

  if (d.headlightType === 'porsche_oval') {
    for (const sx of [-1, 1]) {
      const oval = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), headlightMat);
      oval.scale.set(1.0, 0.72, 1.35);
      oval.position.set(sx * spread, noseH + 0.07, fz - 0.16);
      oval.rotation.x = 0.35;
      group.add(oval);
      // Iconic Porsche 4-point LED DRL matrix
      for (const px of [-0.055, 0.055]) {
        for (const py of [-0.038, 0.038]) {
          const dot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.04), drlMat);
          dot.position.set(sx * spread + px, noseH + 0.08 + py, fz + 0.03);
          group.add(dot);
        }
      }
    }
    return;
  }

  if (d.headlightType === 'c_clamp') {
    // Mahindra Scorpio-N signature C-shaped front LED DRLs
    for (const sx of [-1, 1]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.09), drlMat);
      top.position.set(sx * spread, noseH + 0.09, fz - 0.02);
      group.add(top);
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.09), drlMat);
      side.position.set(sx * (spread + 0.17), noseH - 0.01, fz - 0.02);
      group.add(side);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.09), drlMat);
      bot.position.set(sx * (spread + 0.05), noseH - 0.11, fz - 0.02);
      group.add(bot);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.09), headlightMat);
      pod.position.set(sx * spread, noseH - 0.01, fz - 0.01);
      group.add(pod);
    }
    return;
  }

  if (d.headlightType === 'triple_drl') {
    // Maruti Suzuki Baleno 3-element LED DRL headlamp cluster
    for (const sx of [-1, 1]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.10), headlightMat);
      housing.position.set(sx * spread, noseH + 0.03, fz - 0.04);
      housing.rotation.y = sx * 0.18;
      group.add(housing);
      for (let k = -1; k <= 1; k++) {
        const el = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.05), drlMat);
        el.position.set(sx * spread + k * 0.11, noseH - 0.035, fz + 0.02);
        group.add(el);
      }
    }
    return;
  }

  for (const sx of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.095, 0.12), headlightMat);
    housing.position.set(sx * spread, noseH + 0.03, fz - 0.04);
    housing.rotation.y = sx * 0.20;
    housing.rotation.z = d.headlightType === 'gtr_sharp' ? sx * 0.10 : 0;
    group.add(housing);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.03, 0.08), drlMat);
    strip.position.set(sx * spread, noseH - 0.03, fz + 0.01);
    strip.rotation.y = sx * 0.20;
    group.add(strip);
  }
}

/**
 * Adds distinct front grille / intakes matching each car brand.
 */
function addGrille(group, v, darkMat, chromeMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const yBase = d.groundClearance;
  const grilleY = yBase + d.bodyHeight * (v.class === 'suv' ? 0.56 : 0.32);
  const fz = hL + 0.01;

  if (d.grilleType === 'bmw_kidney') {
    for (const sx of [-0.21, 0.21]) {
      const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.10), darkMat);
      kidney.position.set(sx, grilleY + 0.06, fz - 0.01);
      group.add(kidney);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.04), chromeMat);
      frame.position.set(sx, grilleY + 0.06, fz - 0.03);
      group.add(frame);
    }
    return;
  }

  if (d.grilleType === 'suv_slats') {
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.54, 0.28, 0.08), darkMat);
    cavity.position.set(0, grilleY + 0.08, fz - 0.01);
    group.add(cavity);
    for (let i = -2; i <= 2; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.09), chromeMat);
      slat.position.set(i * 0.19, grilleY + 0.08, fz);
      group.add(slat);
    }
    return;
  }

  if (d.grilleType === 'ev_closed') {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.62, 0.14, 0.06), darkMat);
    panel.position.set(0, yBase + 0.16, fz - 0.01);
    group.add(panel);
    return;
  }

  const w = d.width * (d.grilleType === 'wide_angular' || d.grilleType === 'gtr_wide' ? 0.62 : 0.48);
  const h = v.class === 'suv' ? 0.24 : 0.17;
  const center = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), darkMat);
  center.position.set(0, grilleY, fz - 0.01);
  group.add(center);

  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.32, h * 0.9, 0.08), darkMat);
    side.position.set(sx * (w * 0.5 + 0.22), grilleY, fz - 0.05);
    side.rotation.y = sx * 0.22;
    group.add(side);
  }

  if (v.id === 'hyundai-i20n') {
    const redLip = new THREE.Mesh(
      new THREE.BoxGeometry(d.width * 0.92, 0.032, 0.10),
      new THREE.MeshBasicMaterial({ color: 0xff2e4c })
    );
    redLip.position.set(0, yBase + 0.05, fz - 0.02);
    group.add(redLip);
  } else if (v.class === 'supercar' || v.class === 'gt' || v.class === 'coupe') {
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.98, 0.055, 0.36), darkMat);
    splitter.position.set(0, yBase + 0.03, hL - 0.06);
    group.add(splitter);
  }
}

/**
 * Adds signature taillights + bright center brake glow bar.
 */
function addTaillights(group, v, tailMat, brakeMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const belt = d.groundClearance + d.bodyHeight;
  const ty = belt - 0.06;
  const tz = -hL - 0.01;
  const spread = d.width * 0.34;

  if (d.taillightType === 'quad_ring') {
    for (const sx of [-1, 1]) {
      for (const ox of [0.16, -0.14]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 20), tailMat);
        ring.position.set(sx * spread + sx * ox, ty, tz);
        group.add(ring);
      }
    }
  } else if (d.taillightType === 'full_bar' || d.taillightType === 'v_wing') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.84, 0.065, 0.08), tailMat);
    bar.position.set(0, ty, tz);
    group.add(bar);
    if (d.taillightType === 'v_wing') {
      for (const sx of [-1, 1]) {
        const ang = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.38, 0.05, 0.09), tailMat);
        ang.position.set(sx * d.width * 0.22, ty + 0.04, tz - 0.01);
        ang.rotation.z = -sx * 0.14;
        group.add(ang);
      }
    }
  } else if (d.taillightType === 'y_hex') {
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.08), tailMat);
      bar.position.set(sx * spread, ty, tz);
      group.add(bar);
      for (const deg of [-0.55, 0.55]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.045, 0.08), tailMat);
        arm.position.set(sx * (spread - 0.16), ty + Math.sin(deg) * 0.08, tz);
        arm.rotation.z = deg;
        group.add(arm);
      }
    }
  } else if (d.taillightType === 'vertical_suv') {
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.09), tailMat);
      pillar.position.set(sx * (d.width * 0.41), ty + 0.14, tz + 0.02);
      group.add(pillar);
    }
  } else if (d.taillightType === 'z_connect') {
    // Hyundai i20 N-Line Z-shaped connected rear LED tail lamps
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.68, 0.042, 0.07), tailMat);
    centerBar.position.set(0, ty, tz);
    group.add(centerBar);
    for (const sx of [-1, 1]) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.09), tailMat);
      diag.position.set(sx * spread, ty + 0.02, tz - 0.005);
      diag.rotation.z = sx * 0.55;
      group.add(diag);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.09), tailMat);
      bot.position.set(sx * (spread + 0.04), ty - 0.06, tz - 0.005);
      group.add(bot);
    }
  } else if (d.taillightType === 'c_sweep') {
    // Maruti Suzuki Baleno swept C-shaped rear LED lamps
    for (const sx of [-1, 1]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.048, 0.09), tailMat);
      top.position.set(sx * spread, ty + 0.05, tz);
      group.add(top);
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.10), tailMat);
      outer.position.set(sx * (spread + 0.16), ty - 0.01, tz + 0.02);
      group.add(outer);
      const bot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.09), tailMat);
      bot.position.set(sx * (spread + 0.02), ty - 0.06, tz);
      group.add(bot);
    }
  } else if (d.taillightType === 'l_blade') {
    // BMW M4 crisp L-shaped rear LED signature
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.06, 0.09), tailMat);
      bar.position.set(sx * spread, ty - 0.02, tz);
      group.add(bar);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.09), tailMat);
      leg.position.set(sx * (spread + 0.22), ty + 0.04, tz + 0.02);
      group.add(leg);
    }
  } else {
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.09), tailMat);
      tl.position.set(sx * spread, ty, tz);
      group.add(tl);
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.24), tailMat);
      wrap.position.set(sx * (d.width * 0.47), ty, tz + 0.10);
      group.add(wrap);
    }
  }

  const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.44, 0.045, 0.06), brakeMat);
  brakeBar.position.set(0, belt + 0.02, tz + 0.02);
  group.add(brakeBar);
}

/**
 * Adds bespoke rear wing/spoiler per car profile.
 */
function addWing(group, v, paintMat, carbonMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const belt = d.groundClearance + d.bodyHeight;
  const topY = belt + d.cabinHeight;

  if (d.wingType === 'gt_swan') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.98, 0.055, 0.34), carbonMat);
    deck.position.set(0, belt + 0.44, -hL - 0.06);
    deck.rotation.x = 0.08;
    deck.castShadow = true;
    group.add(deck);
    for (const sx of [-0.42, 0.42]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.18), carbonMat);
      strut.position.set(sx, belt + 0.22, -hL + 0.08);
      strut.rotation.x = -0.25;
      group.add(strut);
    }
    for (const sx of [-d.width * 0.49, d.width * 0.49]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.44), paintMat);
      end.position.set(sx, belt + 0.40, -hL - 0.06);
      group.add(end);
    }
  } else if (d.wingType === 'blade' || d.wingType === 'gt_low') {
    const wy = belt + (d.wingType === 'blade' ? 0.26 : 0.24);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.94, 0.055, 0.30), carbonMat);
    deck.position.set(0, wy, -hL + 0.06);
    deck.rotation.x = 0.06;
    deck.castShadow = true;
    group.add(deck);
    for (const sx of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), carbonMat);
      strut.position.set(sx, wy - 0.12, -hL + 0.12);
      group.add(strut);
    }
    for (const sx of [-d.width * 0.47, d.width * 0.47]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.36), paintMat);
      end.position.set(sx, wy - 0.02, -hL + 0.06);
      group.add(end);
    }
  } else if (d.wingType === 'mk5_arch') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.88, 0.055, 0.26), carbonMat);
    deck.position.set(0, belt + 0.24, -hL + 0.10);
    group.add(deck);
    for (const sx of [-0.74, 0.74]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.20), carbonMat);
      leg.position.set(sx, belt + 0.12, -hL + 0.10);
      leg.rotation.z = sx * 0.22;
      group.add(leg);
    }
  } else if (d.wingType === 'roof_spoiler') {
    const roofZ = Math.max(-hL + 0.22, d.cabinZ - d.cabinLen * 0.44);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.76, 0.065, 0.32), carbonMat);
    sp.position.set(0, topY - 0.01, roofZ - 0.10);
    sp.rotation.x = 0.09;
    sp.castShadow = true;
    group.add(sp);
  } else {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.82, 0.08, 0.20), carbonMat);
    lip.position.set(0, belt + 0.06, -hL + 0.10);
    lip.rotation.x = -0.25;
    group.add(lip);
  }
}

/**
 * Adds sculpted exhaust tips + returns flame meshes for NOS boost.
 */
function addExhausts(group, v, chromeMat, carbonMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const ey = d.groundClearance + 0.12;
  const ez = -hL - 0.02;

  const diff = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.88, 0.22, 0.26), carbonMat);
  diff.position.set(0, ey + 0.02, ez + 0.08);
  group.add(diff);
  for (const fx of [-0.52, -0.24, 0.24, 0.52]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.24), carbonMat);
    fin.position.set(fx, ey + 0.01, ez + 0.04);
    group.add(fin);
  }

  let tipXs = [-0.46, 0.46];
  if (d.exhaustType === 'center_quad') tipXs = [-0.30, -0.11, 0.11, 0.30];
  else if (d.exhaustType === 'center_twin') tipXs = [-0.14, 0.14];
  else if (d.exhaustType === 'quad_split') tipXs = [-0.54, -0.38, 0.38, 0.54];
  else if (d.exhaustType === 'ev_diffuser') tipXs = [-0.44, 0.44];

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: d.exhaustType === 'ev_diffuser' ? 0x00f5ff : 0x00d9ff,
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

  const nosFlames = [];
  for (const tx of tipXs) {
    if (d.exhaustType !== 'ev_diffuser') {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.22, 12), chromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(tx, ey, ez);
      group.add(tip);
    }

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.072, 1.32, 10), flameOuterMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(tx, ey, ez - 0.66);
    cone.visible = false;
    group.add(cone);

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.68, 8), flameInnerMat);
    core.rotation.x = -Math.PI / 2;
    core.position.set(tx, ey, ez - 0.38);
    core.visible = false;
    group.add(core);
    nosFlames.push(cone, core);
  }

  return nosFlames;
}

/**
 * Adds bespoke brand-iconic sculpted 3D details so all 12 cars are unmistakably unique.
 */
function addSignatureDetails(group, v, paintMat, carbonMat, chromeMat) {
  const d = v.dims;
  const hL = d.length * 0.5;
  const belt = d.groundClearance + d.bodyHeight;
  const topY = belt + d.cabinHeight;

  if (v.id === 'lamborghini') {
    // Hex side intake fins, louvered V12 engine bay cover, front aero canards
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.44, 0.04, 0.14), carbonMat);
      slat.position.set(0, belt + 0.09, -hL + 0.65 + i * 0.24);
      slat.rotation.x = 0.22;
      group.add(slat);
    }
    for (const sx of [-1, 1]) {
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.92), paintMat);
      buttress.position.set(sx * (d.width * 0.29), belt + 0.14, -hL + 0.96);
      buttress.rotation.x = -0.18;
      group.add(buttress);
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.24), carbonMat);
      canard.position.set(sx * (d.width * 0.47), d.groundClearance + 0.18, hL - 0.34);
      canard.rotation.y = sx * 0.25;
      group.add(canard);
    }
  } else if (v.id === 'ferrari') {
    // Rear engine window bay with red V6 valve cover hint
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.86), carbonMat);
    bay.position.set(0, belt + 0.05, -hL + 0.98);
    group.add(bay);
    const engineRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.05, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xd90429, metalness: 0.5, roughness: 0.35 })
    );
    engineRed.position.set(0, belt + 0.06, -hL + 0.98);
    group.add(engineRed);
  } else if (v.id === 'porsche-gt3') {
    // Dual hood aero extractor vents + rear deck intake grille
    for (const sx of [-0.30, 0.30]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.32), carbonMat);
      vent.position.set(sx, belt - 0.09, hL - 0.92);
      vent.rotation.x = 0.22;
      group.add(vent);
    }
    const deckGrille = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.52, 0.05, 0.34), carbonMat);
    deckGrille.position.set(0, belt + 0.04, -hL + 0.56);
    group.add(deckGrille);
  } else if (v.id === 'bmw-m4') {
    // Iconic BMW M-Sport triple color grille accent stripes + power dome hood
    const mCols = [0x00a1e4, 0x1d4ed8, 0xdc2626];
    mCols.forEach((col, i) => {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.28, 0.11),
        new THREE.MeshBasicMaterial({ color: col })
      );
      stripe.position.set(-0.28 + i * 0.045, d.groundClearance + d.bodyHeight * 0.38, hL + 0.015);
      group.add(stripe);
    });
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 1.15), paintMat);
    dome.position.set(0, belt + 0.01, hL - 1.05);
    dome.rotation.x = 0.08;
    group.add(dome);
  } else if (v.id === 'nissan-gtr') {
    // Dual hood NACA air ducts
    for (const sx of [-0.34, 0.34]) {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.38), carbonMat);
      duct.position.set(sx, belt - 0.01, hL - 1.12);
      duct.rotation.x = 0.09;
      group.add(duct);
    }
  } else if (v.id === 'toyota-supra') {
    // Signature double-bubble roof contour ridges
    for (const sx of [-0.30, 0.30]) {
      const bubble = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.92), paintMat);
      bubble.position.set(sx, topY + 0.02, d.cabinZ + 0.02);
      group.add(bubble);
    }
  } else if (v.id === 'tata-safari') {
    // Dark Edition muscular skid plates, step bars & sleek hood lettering trim
    const skidF = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.56, 0.12, 0.14), chromeMat);
    skidF.position.set(0, d.groundClearance + 0.05, hL - 0.02);
    group.add(skidF);
    const skidR = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.54, 0.11, 0.14), chromeMat);
    skidR.position.set(0, d.groundClearance + 0.07, -hL + 0.02);
    group.add(skidR);
    for (const sx of [-1, 1]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, d.wheelbaseHalf * 1.48), chromeMat);
      step.position.set(sx * (d.width * 0.50), d.groundClearance + 0.02, 0);
      group.add(step);
    }
  } else if (v.id === 'mahindra-xev9s') {
    // Futuristic cyan EV lower aero strip + shark-fin antenna
    const evTrim = new THREE.Mesh(
      new THREE.BoxGeometry(d.width * 0.78, 0.032, 0.10),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff })
    );
    evTrim.position.set(0, d.groundClearance + 0.08, hL + 0.005);
    group.add(evTrim);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.24), carbonMat);
    fin.position.set(0, topY + 0.07, d.cabinZ - 0.78);
    group.add(fin);
  } else if (v.id === 'mahindra-scorpion') {
    // Bold silver front/rear skid plates & rugged side steps
    const skid = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.62, 0.16, 0.16), chromeMat);
    skid.position.set(0, d.groundClearance + 0.06, hL - 0.02);
    group.add(skid);
    for (const sx of [-1, 1]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.07, d.wheelbaseHalf * 1.5), carbonMat);
      step.position.set(sx * (d.width * 0.51), d.groundClearance + 0.02, 0);
      group.add(step);
    }
  } else if (v.id === 'maruti-baleno') {
    // Signature chrome smile bar below front grille
    const bar = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.56, 0.04, 0.09), chromeMat);
    bar.position.set(0, d.groundClearance + d.bodyHeight * 0.30, hL + 0.01);
    group.add(bar);
  } else if (v.id === 'vinfast-vf7') {
    // Subtle sculpted side shoulder accent trim & roof shark-fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.22), paintMat);
    fin.position.set(0, topY + 0.06, d.cabinZ - 0.74);
    group.add(fin);
  } else if (v.id === 'hyundai-i20n') {
    // Signature N-Line red side skirt & rear diffuser pinstripes
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2e4c });
    for (const sx of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, d.wheelbaseHalf * 1.66), redMat);
      stripe.position.set(sx * (d.width * 0.505), d.groundClearance + 0.045, 0);
      group.add(stripe);
    }
    const rearRed = new THREE.Mesh(new THREE.BoxGeometry(d.width * 0.80, 0.032, 0.09), redMat);
    rearRed.position.set(0, d.groundClearance + 0.05, -hL - 0.015);
    group.add(rearRed);
  }
}

/**
 * Main factory: builds a sculpted, clearcoat-metallic multi-part 3D car for any roster profile.
 */
export function buildSportsCar(vehicle = VEHICLES[0], paintOverride = null, options = {}) {
  const isRival = !!options.isRival;
  const d = vehicle.dims;
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const paintColor = new THREE.Color(paintOverride || vehicle.defaultColor);

  const flakeTex = getFlakeNormal();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.76,
    roughness: 0.17,
    normalMap: flakeTex,
    normalScale: new THREE.Vector2(0.042, 0.042),
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    clearcoatNormalMap: flakeTex,
    clearcoatNormalScale: new THREE.Vector2(0.02, 0.02),
    iridescence: 0.14,
    iridescenceIOR: 1.32,
    sheen: 0.38,
    sheenRoughness: 0.32,
    sheenColor: paintColor.clone().lerp(new THREE.Color(0xffffff), 0.52),
    envMapIntensity: 1.38,
    reflectivity: 1.0,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: vehicle.accentColor || '#11151d',
    metalness: 0.45,
    roughness: 0.34,
    envMapIntensity: 1.1,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1526,
    metalness: 0.35,
    roughness: 0.10,
    clearcoat: 0.9,
    clearcoatRoughness: 0.09,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.88,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: d.rimColor || '#cbd5e1',
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.4,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.85,
    metalness: 0.06,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: vehicle.caliperColor || '#ffb703',
    roughness: 0.28,
    metalness: 0.38,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    metalness: 0.96,
    roughness: 0.12,
    envMapIntensity: 1.5,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    emissive: 0xcce8ff,
    emissiveIntensity: 3.3,
    roughness: 0.08,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: vehicle.class === 'ev_suv' ? 0x00f5ff : 0xe0f8ff,
    emissiveIntensity: 2.3,
    roughness: 0.08,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a3c,
    emissive: 0xff1e32,
    emissiveIntensity: 2.1,
    roughness: 0.10,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b47,
    emissive: 0xff0d22,
    emissiveIntensity: 0.7,
    roughness: 0.10,
  });

  // Under-car soft contact AO shadow sized to vehicle footprint
  const aoTex = createContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(d.width * 1.48, d.length * 1.24),
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // ---------------- 1. SCULPTED EXTRUDED LOWER HULL ----------------
  const hullMesh = new THREE.Mesh(buildLowerBodyGeometry(vehicle), paintMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  bodyTilt.add(hullMesh);

  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.09, d.wheelbaseHalf * 1.72),
      carbonMat
    );
    skirt.position.set(sx * (d.width * 0.49), d.groundClearance + 0.04, 0);
    bodyTilt.add(skirt);

    if (vehicle.class === 'supercar' || vehicle.class === 'gt' || vehicle.class === 'coupe') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.20, 0.78), carbonMat);
      blade.position.set(sx * (d.width * 0.485), d.groundClearance + d.bodyHeight * 0.56, -0.35);
      blade.rotation.x = 0.08;
      bodyTilt.add(blade);
    }
  }

  // Sculpted wheel arch flares tucked seamlessly inside fenders (no hood protrusion!)
  const wellMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const isSuv = vehicle.class === 'suv' || vehicle.class === 'ev_suv';
  const archR = d.wheelRadius + (isSuv ? 0.044 : 0.018);
  const archTube = isSuv ? 0.052 : 0.032;
  const archGeo = new THREE.TorusGeometry(archR, archTube, 10, 22, Math.PI * 0.84);
  const wellGeo = new THREE.CylinderGeometry(d.wheelRadius + 0.008, d.wheelRadius + 0.008, d.wheelWidth + 0.1, 18);
  wellGeo.rotateZ(Math.PI / 2);

  for (const sx of [-1, 1]) {
    for (const sz of [d.wheelbaseHalf, -d.wheelbaseHalf]) {
      const arch = new THREE.Mesh(archGeo, isSuv ? carbonMat : paintMat);
      arch.rotation.y = Math.PI / 2;
      arch.rotation.z = Math.PI * 0.08;
      arch.scale.set(1, isSuv ? 1.0 : 0.82, 1);
      arch.position.set(sx * (d.trackHalf - 0.06), d.wheelRadius - (isSuv ? 0.015 : 0.032), sz);
      bodyTilt.add(arch);

      const well = new THREE.Mesh(wellGeo, wellMat);
      well.position.set(sx * (d.trackHalf - 0.11), d.wheelRadius - 0.01, sz);
      bodyTilt.add(well);
    }
  }

  // ---------------- 2. SCULPTED CABIN, GLASS & AERO MIRRORS ----------------
  const cabinMesh = new THREE.Mesh(
    buildCabinGeometry(vehicle),
    vehicle.class === 'ev_suv' || vehicle.id === 'tata-safari' ? carbonMat : paintMat
  );
  cabinMesh.castShadow = true;
  cabinMesh.receiveShadow = true;
  bodyTilt.add(cabinMesh);

  const glassMesh = new THREE.Mesh(buildGlassShell(vehicle), glassMat);
  bodyTilt.add(glassMesh);

  const belt = d.groundClearance + d.bodyHeight;
  const mirrorZ = d.cabinZ + d.cabinLen * 0.28;
  for (const sx of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.08), carbonMat);
    stalk.position.set(sx * (d.width * 0.44), belt + 0.09, mirrorZ);
    bodyTilt.add(stalk);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), paintMat);
    cap.scale.set(1.25, 0.65, 0.92);
    cap.position.set(sx * (d.width * 0.51), belt + 0.11, mirrorZ - 0.02);
    bodyTilt.add(cap);
  }

  if (vehicle.class === 'suv') {
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, d.cabinLen * 0.72), chromeMat);
      rail.position.set(sx * (d.width * 0.34), belt + d.cabinHeight + 0.035, d.cabinZ - 0.18);
      bodyTilt.add(rail);
    }
  }

  // ---------------- 3. SIGNATURE LIGHTS, GRILLE, WING & EXHAUSTS ----------------
  addHeadlights(bodyTilt, vehicle, headlightMat, drlMat);
  addGrille(bodyTilt, vehicle, carbonMat, chromeMat);
  addTaillights(bodyTilt, vehicle, tailLightMat, brakeLightMat);
  addWing(bodyTilt, vehicle, paintMat, carbonMat);
  addSignatureDetails(bodyTilt, vehicle, paintMat, carbonMat, chromeMat);
  const nosFlames = addExhausts(bodyTilt, vehicle, chromeMat, carbonMat);

  // Subtle shimmering heat-haze sprites trailing behind NOS exhaust flames
  const heatSprites = [];
  if (!isRival) {
    const hazeTex = getHeatHazeTex();
    for (const sx of [-0.28, 0.28]) {
      const hm = new THREE.SpriteMaterial({
        map: hazeTex,
        color: 0xdcf8ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hs = new THREE.Sprite(hm);
      hs.position.set(sx, d.groundClearance + 0.18, -d.length * 0.5 - 1.55);
      hs.scale.set(0.9, 0.65, 1);
      hs.visible = false;
      bodyTilt.add(hs);
      heatSprites.push(hs);
    }
  }

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.13, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
  );
  plate.position.set(0, d.groundClearance + d.bodyHeight * 0.48, -d.length * 0.5 - 0.015);
  bodyTilt.add(plate);

  // Dynamic headlight SpotLights + low road-kissing rear tail glow (player car only for silky 60 FPS & zero glare!)
  let headSpotL = null;
  let headSpotR = null;
  let nosLight = null;
  if (!isRival) {
    headSpotL = new THREE.SpotLight(0xe8f4ff, 68, 100, 0.52, 0.65, 1.3);
    headSpotL.position.set(-d.width * 0.33, belt * 0.85, d.length * 0.44);
    headSpotL.target.position.set(-0.5, -0.6, 26);
    bodyTilt.add(headSpotL, headSpotL.target);

    headSpotR = new THREE.SpotLight(0xe8f4ff, 68, 100, 0.52, 0.65, 1.3);
    headSpotR.position.set(d.width * 0.33, belt * 0.85, d.length * 0.44);
    headSpotR.target.position.set(0.5, -0.6, 26);
    bodyTilt.add(headSpotR, headSpotR.target);

    nosLight = new THREE.PointLight(0x00e5ff, 0, 18, 1.6);
    nosLight.position.set(0, 0.48, -d.length * 0.5 - 1.25);
    bodyTilt.add(nosLight);
  }

  const tailGlow = new THREE.PointLight(0xff1e32, isRival ? 1.4 : 2.5, isRival ? 9 : 13, 1.8);
  tailGlow.position.set(0, 0.44, -d.length * 0.5 - 0.92);
  bodyTilt.add(tailGlow);

  // ---------------- 4. MULTI-SPOKE ALLOY WHEELS + ROTORS + CALIPERS ----------------
  const wheelCoords = [
    { x: -d.trackHalf, z: d.wheelbaseHalf, isFront: true },
    { x: d.trackHalf, z: d.wheelbaseHalf, isFront: true },
    { x: -d.trackHalf - 0.015, z: -d.wheelbaseHalf, isFront: false },
    { x: d.trackHalf + 0.015, z: -d.wheelbaseHalf, isFront: false },
  ];

  const wheels = [];
  const frontPivots = [];
  const r = d.wheelRadius;
  const w = d.wheelWidth;
  const rimR = r * 0.68;
  const spokes = d.spokeCount || 7;

  const tireGeo = new THREE.CylinderGeometry(r, r, w, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(rimR, 0.025, 8, 24);
  rimLipGeo.rotateY(Math.PI / 2);
  const barrelGeo = new THREE.CylinderGeometry(rimR - 0.01, rimR - 0.01, w - 0.02, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, w * 0.42, 16);
  rotorGeo.rotateZ(Math.PI / 2);

  for (const wc of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, r, wc.z);
    root.add(steerPivot);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.10, rimR * 0.62, 0.14), caliperMat);
    caliper.position.set(wc.x < 0 ? 0.06 : -0.06, 0.04, -rimR * 0.56);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const outX = wc.x < 0 ? -w * 0.49 : w * 0.49;
    const lip = new THREE.Mesh(rimLipGeo, chromeMat);
    lip.position.x = outX;
    spinGroup.add(lip);

    const barrel = new THREE.Mesh(barrelGeo, carbonMat);
    spinGroup.add(barrel);

    const rotor = new THREE.Mesh(rotorGeo, chromeMat);
    spinGroup.add(rotor);

    for (let s = 0; s < spokes; s++) {
      const ang = (s / spokes) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.036, rimR * 0.92, 0.036), alloyMat);
      spoke.position.set(wc.x < 0 ? -w * 0.42 : w * 0.42, Math.cos(ang) * rimR * 0.44, Math.sin(ang) * rimR * 0.44);
      spoke.rotation.x = ang;
      spinGroup.add(spoke);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w * 0.94, 12), paintMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    wheels.push(spinGroup);
    if (wc.isFront) frontPivots.push(steerPivot);
  }

  let wheelAngle = 0;

  function setPaintColor(hex) {
    paintMat.color.set(hex);
    paintMat.sheenColor.set(hex).lerp(new THREE.Color(0xffffff), 0.55);
  }

  function setEnvMap(envTex) {
    paintMat.envMap = envTex;
    glassMat.envMap = envTex;
    chromeMat.envMap = envTex;
    alloyMat.envMap = envTex;
    paintMat.needsUpdate = true;
    glassMat.needsUpdate = true;
  }

  // Optional .glb override loader (if /models/<id>.glb exists in public/models/)
  if (vehicle.id && typeof window !== 'undefined' && window.__NFS_ENABLE_GLB_MODELS__) {
    gltfLoader.load(
      `/models/${vehicle.id}.glb`,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        if (size.z > 0.1) {
          const s = d.length / size.z;
          model.scale.setScalar(s);
          box.setFromObject(model);
          model.position.y -= box.min.y;
          bodyTilt.clear();
          bodyTilt.add(model);
        }
      },
      undefined,
      () => {}
    );
  }

  function updateVisuals({ speed, steerAngle, isBraking, isNos, pitch, roll, dt, isDay }) {
    wheelAngle += (speed / r) * dt;
    for (const wh of wheels) wh.rotation.x = wheelAngle;
    for (const p of frontPivots) p.rotation.y = steerAngle;

    bodyTilt.rotation.x = THREE.MathUtils.lerp(bodyTilt.rotation.x, pitch, 1 - Math.exp(-12 * dt));
    bodyTilt.rotation.z = THREE.MathUtils.lerp(bodyTilt.rotation.z, roll, 1 - Math.exp(-12 * dt));

    brakeLightMat.emissiveIntensity = isBraking ? 4.4 : 0.7;
    tailLightMat.emissiveIntensity = isBraking ? 3.8 : 2.1;
    tailGlow.intensity = isBraking ? 5.2 : isDay ? 0.8 : 2.5;

    if (headSpotL) headSpotL.intensity = isDay ? 8 : 68;
    if (headSpotR) headSpotR.intensity = isDay ? 8 : 68;
    headlightMat.emissiveIntensity = isDay ? 1.2 : isRival ? 2.2 : 3.3;
    if (nosLight) nosLight.intensity = isNos ? (isDay ? 6 : 16) : 0;

    const flicker = 0.85 + Math.random() * 0.45;
    for (let i = 0; i < nosFlames.length; i++) {
      const f = nosFlames[i];
      f.visible = isNos;
      if (isNos) {
        const isCore = i % 2 === 1;
        f.scale.set(isCore ? 0.9 : 1.05, flicker * (isCore ? 1.0 : 1.25), isCore ? 0.9 : 1.05);
      }
    }

    // Ripple shimmering heat haze behind exhausts during NOS Boost
    const tNow = performance.now() * 0.012;
    for (let i = 0; i < heatSprites.length; i++) {
      const hs = heatSprites[i];
      hs.visible = isNos;
      if (isNos) {
        const wave = 1.0 + Math.sin(tNow + i * 2.1) * 0.24;
        hs.scale.set(1.15 * wave, 0.72 * (2.0 - wave * 0.6), 1);
        hs.position.z = -d.length * 0.5 - 1.45 - ((tNow * 0.12 + i * 0.5) % 0.65);
        hs.material.opacity = isDay ? 0.22 : 0.36;
      }
    }
  }

  return {
    root,
    bodyTilt,
    paintMat,
    setPaintColor,
    setEnvMap,
    updateVisuals,
    vehicle,
    rearWheelOffsets: [
      new THREE.Vector3(-d.trackHalf, 0.06, -d.wheelbaseHalf),
      new THREE.Vector3(d.trackHalf, 0.06, -d.wheelbaseHalf),
    ],
  };
}
