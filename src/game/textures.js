import * as THREE from 'three';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, anisotropy = 8, wrapX = THREE.RepeatWrapping, wrapY = THREE.RepeatWrapping } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapX;
  tex.wrapT = wrapY;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(anisotropy, 16);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-res 4-lane asphalt albedo, roughness (wet monsoon streaks), and bump maps.
 * U = across road width (0..1), V = along road length (tiling).
 */
export function createAsphaltTextures(maxAnisotropy = 8) {
  const size = 1024;
  const rand = seededRandom(40219);

  // Albedo canvas
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cCtx = colCanvas.getContext('2d');

  // Roughness canvas (lower value = wetter / glossier reflection)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Bump canvas (aggregate + cracks)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // Base dark wet tarmac
  cCtx.fillStyle = '#1b1f27';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b8b8b8'; // ~0.72 roughness baseline
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Fine asphalt mineral grain
  for (let i = 0; i < 60000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 2.2;
    const v = 22 + Math.floor(rand() * 28);
    const blueTint = Math.floor(rand() * 6);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5 + blueTint})`;
    cCtx.fillRect(x, y, sz, sz);

    const bv = 90 + Math.floor(rand() * 90);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, sz, sz);
  }

  // Worn darkened tire tracks for 4 lanes
  const laneCenters = [0.155, 0.385, 0.615, 0.845];
  for (const lc of laneCenters) {
    for (const offset of [-0.045, 0.045]) {
      const cx = (lc + offset) * size;
      const g = cCtx.createLinearGradient(cx - 28, 0, cx + 28, 0);
      g.addColorStop(0, 'rgba(8,10,14,0)');
      g.addColorStop(0.5, 'rgba(8,10,14,0.45)');
      g.addColorStop(1, 'rgba(8,10,14,0)');
      cCtx.fillStyle = g;
      cCtx.fillRect(cx - 28, 0, 56, size);

      // Slightly glossier compacted tire polish
      const rg = rCtx.createLinearGradient(cx - 32, 0, cx + 32, 0);
      rg.addColorStop(0, 'rgba(70,70,70,0)');
      rg.addColorStop(0.5, 'rgba(65,65,65,0.75)');
      rg.addColorStop(1, 'rgba(70,70,70,0)');
      rCtx.fillStyle = rg;
      rCtx.fillRect(cx - 32, 0, 64, size);
    }
  }

  // Monsoon damp puddle streaks (elongated vertically for seamless feel)
  for (let i = 0; i < 48; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 22 + rand() * 80;
    const ry = 90 + rand() * 240;
    const grad = rCtx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
    grad.addColorStop(0, 'rgba(28,28,28,0.82)');
    grad.addColorStop(0.55, 'rgba(55,55,55,0.45)');
    grad.addColorStop(1, 'rgba(180,180,180,0)');
    rCtx.save();
    rCtx.translate(px, py);
    rCtx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    rCtx.translate(-px, -py);
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(px, py, Math.max(rx, ry), 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    // Slightly darker albedo inside damp patches
    const cGrad = cCtx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
    cGrad.addColorStop(0, 'rgba(6,8,14,0.38)');
    cGrad.addColorStop(1, 'rgba(6,8,14,0)');
    cCtx.save();
    cCtx.translate(px, py);
    cCtx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    cCtx.translate(-px, -py);
    cCtx.fillStyle = cGrad;
    cCtx.beginPath();
    cCtx.arc(px, py, Math.max(rx, ry), 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  // Subtle branching tar cracks
  cCtx.strokeStyle = 'rgba(7,8,12,0.55)';
  bCtx.strokeStyle = 'rgba(22,22,22,0.85)';
  for (let i = 0; i < 24; i++) {
    let x = rand() * size;
    let y = rand() * size;
    const len = 30 + rand() * 140;
    cCtx.lineWidth = 1.2 + rand() * 1.4;
    bCtx.lineWidth = 2.0 + rand() * 1.5;
    cCtx.beginPath();
    bCtx.beginPath();
    cCtx.moveTo(x, y);
    bCtx.moveTo(x, y);
    const steps = 8;
    for (let s = 0; s < steps; s++) {
      x += (rand() - 0.5) * 28;
      y += len / steps + (rand() - 0.5) * 10;
      cCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  // Slight edge drainage grime near shoulders
  for (const edge of [0, 1]) {
    const x0 = edge === 0 ? 0 : size;
    const x1 = edge === 0 ? 64 : size - 64;
    const g = cCtx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(32,29,24,0.65)');
    g.addColorStop(1, 'rgba(32,29,24,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(Math.min(x0, x1), 0, 64, size);
  }

  // Lane markings: Crisp outer white shoulder lines
  cCtx.fillStyle = 'rgba(228,233,242,0.88)';
  cCtx.fillRect(size * 0.036, 0, 12, size);
  cCtx.fillRect(size * 0.964 - 12, 0, 12, size);

  // Subtle shoulder rumble strip notches inside outer edge
  cCtx.fillStyle = 'rgba(210,215,225,0.28)';
  for (let y = 0; y < size; y += 32) {
    cCtx.fillRect(size * 0.022, y, 10, 14);
    cCtx.fillRect(size * 0.978 - 10, y, 10, 14);
    bCtx.fillStyle = 'rgba(40,40,40,0.65)';
    bCtx.fillRect(size * 0.022, y, 10, 14);
    bCtx.fillRect(size * 0.978 - 10, y, 10, 14);
  }

  // Dashed white lane dividers separating lanes 1|2 and 3|4
  cCtx.fillStyle = 'rgba(222,228,238,0.8)';
  for (const u of [0.27, 0.73]) {
    const x = u * size - 5;
    for (let y = 24; y < size; y += 256) {
      cCtx.fillRect(x, y, 10, 128);
    }
  }

  // Double amber/yellow highway center divider (classic expressway feel)
  cCtx.fillStyle = 'rgba(245,180,45,0.92)';
  cCtx.fillRect(size * 0.5 - 12, 0, 8, size);
  cCtx.fillRect(size * 0.5 + 4, 0, 8, size);

  // Paint is slightly smoother than aggregate in roughness map
  rCtx.fillStyle = 'rgba(90,90,90,0.45)';
  rCtx.fillRect(size * 0.036, 0, 12, size);
  rCtx.fillRect(size * 0.964 - 12, 0, 12, size);
  rCtx.fillRect(size * 0.5 - 12, 0, 8, size);
  rCtx.fillRect(size * 0.5 + 4, 0, 8, size);

  return {
    map: finalizeTexture(colCanvas, { srgb: true, anisotropy: maxAnisotropy }),
    roughnessMap: finalizeTexture(roughCanvas, { srgb: false, anisotropy: maxAnisotropy }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, anisotropy: maxAnisotropy }),
  };
}

export function createCurbTexture(maxAnisotropy = 8) {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const stripes = 4;
  const sh = h / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#e5e7eb';
    ctx.fillRect(0, i * sh, w, sh);
    // Subtle concrete bevel shading
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, i * sh, w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, 0, 14, h);
  }
  // Tire scuff noise
  const rand = seededRandom(884);
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = `rgba(12,14,18,${rand() * 0.2})`;
    ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 14, 1 + rand() * 3);
  }
  return finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy });
}

export function createGuardrailTexture(maxAnisotropy = 8) {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Galvanized W-beam steel gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#7e8896');
  grad.addColorStop(0.2, '#b4becb');
  grad.addColorStop(0.35, '#59616d');
  grad.addColorStop(0.5, '#9ea8b6');
  grad.addColorStop(0.65, '#4b525c');
  grad.addColorStop(0.85, '#aeb8c5');
  grad.addColorStop(1.0, '#3a4048');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal metallic brush lines
  const rand = seededRandom(9931);
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, rand() * h, w, 1);
  }

  // Reflective orange/white highway tabs
  ctx.fillStyle = '#ff6b1a';
  ctx.fillRect(w * 0.45, h * 0.36, 30, h * 0.28);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(w * 0.45 + 32, h * 0.36, 18, h * 0.28);

  return finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy });
}

export function createChevronTexture(maxAnisotropy = 8) {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, w, h);

  // Border frame
  ctx.strokeStyle = '#ff6b00';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Bright amber chevron arrow pointing right
  ctx.fillStyle = '#ff7b00';
  ctx.beginPath();
  ctx.moveTo(46, 26);
  ctx.lineTo(132, 26);
  ctx.lineTo(212, h / 2);
  ctx.lineTo(132, h - 26);
  ctx.lineTo(46, h - 26);
  ctx.lineTo(126, h / 2);
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy, wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

export function createStartLineTexture(maxAnisotropy = 8) {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  const cols = 32;
  const rows = 4;
  const cw = w / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(245,248,255,0.95)' : 'rgba(18,22,30,0.92)';
      ctx.fillRect(c * cw, 64 + r * ch, cw, ch);
    }
  }
  // Neon cyan & amber accent bars flanking start line
  ctx.fillStyle = 'rgba(0, 229, 255, 0.9)';
  ctx.fillRect(0, 48, w, 10);
  ctx.fillStyle = 'rgba(255, 115, 0, 0.9)';
  ctx.fillRect(0, 198, w, 10);

  return finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy, wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

export function createBannerTexture(title, subtitle, accent = '#00e5ff', maxAnisotropy = 8) {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal subtle stripes
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let x = -h; x < w + h; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x - 60, h);
    ctx.lineTo(x - 88, h);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing top/bottom border
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  // Title text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 72px Orbitron, "Segoe UI", sans-serif';
  ctx.fillText(title, w / 2, h * 0.43);

  // Subtitle
  ctx.fillStyle = accent;
  ctx.font = '700 32px "Chakra Petch", "Segoe UI", sans-serif';
  ctx.fillText(subtitle, w / 2, h * 0.76);

  return finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy, wrapX: THREE.ClampToEdgeWrapping, wrapY: THREE.ClampToEdgeWrapping });
}

export function createBuildingFacadeTexture(seed = 1, maxAnisotropy = 8) {
  const w = 512;
  const h = 1024;
  const rand = seededRandom(seed * 7919);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Emissive map (subtle recessed glowing interiors, balanced so hero cars pop!)
  const eCanvas = document.createElement('canvas');
  eCanvas.width = w;
  eCanvas.height = h;
  const eCtx = eCanvas.getContext('2d');

  // Architectural concrete/slate facade gradient (subtle vertical ambient occlusion)
  const wallBase = 24 + Math.floor(rand() * 20);
  const wGrad = ctx.createLinearGradient(0, 0, 0, h);
  wGrad.addColorStop(0, `rgb(${wallBase + 10}, ${wallBase + 14}, ${wallBase + 22})`);
  wGrad.addColorStop(0.75, `rgb(${wallBase}, ${wallBase + 4}, ${wallBase + 12})`);
  wGrad.addColorStop(1, `rgb(${Math.max(10, wallBase - 8)}, ${Math.max(12, wallBase - 6)}, ${Math.max(16, wallBase)})`);
  ctx.fillStyle = wGrad;
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Architectural spandrel ribs / concrete texture
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 8, 1 + rand() * 3);
  }

  // Vertical recessed pilasters between bays
  const cols = 4;
  const cw = (w - 48) / cols;
  for (let c = 0; c <= cols; c++) {
    const px = 20 + c * cw;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(px, 0, 8, h - 130);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(px + 8, 0, 2, h - 130);
  }

  // Ground floor commercial storefront awning + recessed glazing
  const signColors = ['#d97706', '#0284c7', '#be123c', '#0f766e', '#a16207'];
  const sc = signColors[Math.floor(rand() * signColors.length)];
  ctx.fillStyle = '#0e131e';
  ctx.fillRect(0, h - 132, w, 132);
  // Subtle awning ledge highlight
  ctx.fillStyle = '#273142';
  ctx.fillRect(0, h - 136, w, 10);
  ctx.fillStyle = sc;
  ctx.fillRect(16, h - 118, w - 32, 22);
  eCtx.fillStyle = sc;
  eCtx.globalAlpha = 0.7;
  eCtx.fillRect(16, h - 118, w - 32, 22);
  eCtx.globalAlpha = 1.0;

  for (let x = 28; x < w - 50; x += 118) {
    const lit = rand() > 0.3;
    ctx.fillStyle = lit ? '#7c5321' : '#0b101b';
    ctx.fillRect(x, h - 84, 88, 72);
    // Storefront vertical mullions
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(x + 28, h - 84, 3, 72);
    ctx.fillRect(x + 58, h - 84, 3, 72);
    if (lit) {
      const sg = eCtx.createLinearGradient(0, h - 84, 0, h - 12);
      sg.addColorStop(0, '#4d3214');
      sg.addColorStop(1, '#855823');
      eCtx.fillStyle = sg;
      eCtx.fillRect(x + 3, h - 81, 82, 66);
    }
  }

  // Upper floor varied recessed windows with sills, blinds & mullions
  const rows = 9;
  const rh = (h - 178) / rows;
  for (let r = 0; r < rows; r++) {
    // Horizontal concrete floor slab spandrel band
    const sy = 28 + r * rh;
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(0, sy - 6, w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(0, sy - 2, w, 6);

    for (let c = 0; c < cols; c++) {
      const x = 32 + c * cw + 6;
      const y = sy + 10;
      const ww = cw - 20;
      const wh = rh - 24;

      // Deep recessed window frame
      ctx.fillStyle = '#070a10';
      ctx.fillRect(x - 4, y - 4, ww + 8, wh + 8);
      // Concrete sill
      ctx.fillStyle = '#364152';
      ctx.fillRect(x - 5, y + wh + 3, ww + 10, 5);

      const litRoll = rand();
      if (litRoll > 0.64) {
        const warm = rand() > 0.3;
        const dim = 0.45 + rand() * 0.45;
        const col = warm
          ? `rgba(218, 168, 98, ${dim})`
          : `rgba(110, 178, 224, ${dim * 0.85})`;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, ww, wh);

        // Partial blind / curtain shading on top half for realistic depth
        if (rand() > 0.42) {
          ctx.fillStyle = 'rgba(8, 12, 22, 0.55)';
          ctx.fillRect(x, y, ww, wh * (0.28 + rand() * 0.32));
        }

        // Emissive glow (softly toned down so cars stay hero!)
        const eg = eCtx.createLinearGradient(0, y, 0, y + wh);
        eg.addColorStop(0, warm ? 'rgba(130, 88, 36, 0.55)' : 'rgba(42, 92, 130, 0.55)');
        eg.addColorStop(1, warm ? 'rgba(180, 122, 48, 0.78)' : 'rgba(56, 126, 175, 0.72)');
        eCtx.fillStyle = eg;
        eCtx.fillRect(x + 2, y + wh * 0.18, ww - 4, wh * 0.8);
      } else {
        // Subtle sky reflection on unlit dark glass
        const gg = ctx.createLinearGradient(x, y, x + ww, y + wh);
        gg.addColorStop(0, '#162238');
        gg.addColorStop(0.5, '#0b1220');
        gg.addColorStop(1, '#101b2e');
        ctx.fillStyle = gg;
        ctx.fillRect(x, y, ww, wh);
      }

      // Crisp aluminum window mullions (cross pane dividers)
      ctx.fillStyle = '#111622';
      ctx.fillRect(x + ww * 0.5 - 1.5, y, 3, wh);
      ctx.fillRect(x, y + wh * 0.58 - 1, ww, 2.5);
      eCtx.fillStyle = '#000000';
      eCtx.fillRect(x + ww * 0.5 - 1.5, y, 3, wh);
      eCtx.fillRect(x, y + wh * 0.58 - 1, ww, 2.5);
    }
  }

  return {
    map: finalizeTexture(canvas, { srgb: true, anisotropy: maxAnisotropy }),
    emissiveMap: finalizeTexture(eCanvas, { srgb: true, anisotropy: maxAnisotropy }),
  };
}

export function createGroundTexture(maxAnisotropy = 8) {
  const size = 512;
  const rand = seededRandom(5512);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#151c16';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const g = 24 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.72)}, ${g}, ${Math.floor(g * 0.65)})`;
    ctx.fillRect(x, y, r, r);
  }
  return finalizeTexture(canvas, { repeatX: 60, repeatY: 60, srgb: true, anisotropy: maxAnisotropy });
}

export function createWaterBumpTexture(maxAnisotropy = 4) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const rand = seededRandom(31415);
  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 8) {
      const wave = Math.sin((x / size) * Math.PI * 10 + (y / size) * Math.PI * 6) * 40 + (rand() - 0.5) * 35;
      const v = Math.max(0, Math.min(255, Math.floor(128 + wave)));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 10, 3);
    }
  }
  return finalizeTexture(canvas, { repeatX: 16, repeatY: 8, srgb: false, anisotropy: maxAnisotropy });
}

export function createSmokeSprite() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(220,226,238,0.65)');
  g.addColorStop(0.45, 'rgba(180,190,205,0.28)');
  g.addColorStop(1, 'rgba(150,160,175,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSprite() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,220,180,0.55)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless micro-metallic flake tangent-space normal map for clearcoat paint.
 */
export function createMetallicFlakeNormalMap() {
  const size = 256;
  const rand = seededRandom(77312);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    // Random tiny tilt normal centered around (0, 0, 1) -> RGB (128, 128, 255)
    const nx = (rand() - 0.5) * 0.42;
    const ny = (rand() - 0.5) * 0.42;
    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
    d[i * 4] = Math.floor((nx * 0.5 + 0.5) * 255);
    d[i * 4 + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
    d[i * 4 + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { repeatX: 6, repeatY: 6, srgb: false, anisotropy: 4 });
}

/**
 * Converts a grayscale height canvas into a true tangent-space normal map via Sobel filter.
 */
function heightCanvasToNormalCanvas(heightCanvas, strength = 2.0) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d');
  const dst = oCtx.createImageData(w, h);
  const od = dst.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const d = sample(x, y + 1);
      let nx = (l - r) * strength;
      let ny = (u - d) * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const idx = (y * w + x) * 4;
      od[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      od[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      od[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      od[idx + 3] = 255;
    }
  }
  oCtx.putImageData(dst, 0, 0);
  return outCanvas;
}

/**
 * Generates crisp asphalt aggregate + rut + rumble-edge tangent-space normal map.
 */
export function createAsphaltNormalMap(maxAnisotropy = 8) {
  const size = 512;
  const rand = seededRandom(50119);
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const ctx = hCanvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Fine mineral grain height
  for (let i = 0; i < 32000; i++) {
    const v = 90 + Math.floor(rand() * 88);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2.2, 1 + rand() * 2.2);
  }

  // Slight depressed tire wear ruts across 4 lanes
  for (const lc of [0.155, 0.385, 0.615, 0.845]) {
    for (const off of [-0.045, 0.045]) {
      const cx = (lc + off) * size;
      const g = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
      g.addColorStop(0, 'rgba(85,85,85,0)');
      g.addColorStop(0.5, 'rgba(72,72,72,0.55)');
      g.addColorStop(1, 'rgba(85,85,85,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 18, 0, 36, size);
    }
  }

  // Shoulder rumble strip grooves
  ctx.fillStyle = '#282828';
  for (let y = 0; y < size; y += 16) {
    ctx.fillRect(size * 0.022, y, 5, 7);
    ctx.fillRect(size * 0.978 - 5, y, 5, 7);
  }

  // Subtle branching cracks
  ctx.strokeStyle = '#1d1d1d';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 20;
      y += 14 + rand() * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const nCanvas = heightCanvasToNormalCanvas(hCanvas, 2.3);
  return finalizeTexture(nCanvas, { srgb: false, anisotropy: maxAnisotropy });
}

/**
 * Generates beveled rumble-curb normal map so red/white apex strips catch grazing light.
 */
export function createCurbNormalMap(maxAnisotropy = 8) {
  const w = 128;
  const h = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const ctx = hCanvas.getContext('2d');
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, w, h);

  const stripes = 8;
  const sh = h / stripes;
  for (let i = 0; i < stripes; i++) {
    const g = ctx.createLinearGradient(0, i * sh, 0, (i + 1) * sh);
    g.addColorStop(0.0, '#404040');
    g.addColorStop(0.18, '#d0d0d0');
    g.addColorStop(0.82, '#d0d0d0');
    g.addColorStop(1.0, '#404040');
    ctx.fillStyle = g;
    ctx.fillRect(0, i * sh, w, sh);
  }
  const nCanvas = heightCanvasToNormalCanvas(hCanvas, 2.6);
  return finalizeTexture(nCanvas, { srgb: false, anisotropy: maxAnisotropy });
}

/**
 * Soft volumetric-style angled God Ray / sunbeam light-shaft gradient.
 */
export function createGodRayTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const gX = ctx.createLinearGradient(0, 0, w, 0);
  gX.addColorStop(0, 'rgba(255,220,165,0)');
  gX.addColorStop(0.5, 'rgba(255,226,180,0.45)');
  gX.addColorStop(1, 'rgba(255,220,165,0)');
  ctx.fillStyle = gX;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'destination-in';
  const gY = ctx.createLinearGradient(0, 0, 0, h);
  gY.addColorStop(0, 'rgba(255,255,255,0)');
  gY.addColorStop(0.22, 'rgba(255,255,255,1)');
  gY.addColorStop(0.85, 'rgba(255,255,255,0.35)');
  gY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gY;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft shimmering heat-haze distortion puff sprite for behind NOS exhaust flames.
 */
export function createHeatHazeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(180,245,255,0.36)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.75, 'rgba(120,220,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
