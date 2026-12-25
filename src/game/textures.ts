import * as THREE from 'three';

function hash2d(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Procedural sparkly snow albedo + subtle roughness variation */
export function createSnowTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#f2f8fc';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft snow drifts
  for (let i = 0; i < 42; i++) {
    const x = hash2d(i, 1, 3) * size;
    const y = hash2d(i, 2, 5) * size;
    const r = 18 + hash2d(i, 3, 7) * 42;
    const g = cCtx.createRadialGradient(x, y, 2, x, y, r);
    const bright = hash2d(i, 4, 11) > 0.45;
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.45)' : 'rgba(205,226,242,0.35)');
    g.addColorStop(1, 'rgba(242,248,252,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 2, x, y, r);
    bg.addColorStop(0, bright ? 'rgba(220,220,220,0.45)' : 'rgba(70,70,70,0.35)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Tiny crystalline sparkles
  for (let i = 0; i < 320; i++) {
    const x = hash2d(i, 9, 17) * size;
    const y = hash2d(i, 11, 19) * size;
    cCtx.fillStyle =
      i % 5 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(218,236,248,0.65)';
    cCtx.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    bCtx.fillStyle = 'rgba(255,255,255,0.45)';
    bCtx.fillRect(x, y, 1.5, 1.5);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/** Procedural carved ice-block bump texture for glossy tactile facets */
export function createIceBlockBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Inner frosted rim frame
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // Diagonal ice grain sheen lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size * 0.55, size);
    ctx.stroke();
  }

  // Subtle frost micro-pitting
  for (let i = 0; i < 180; i++) {
    const x = hash2d(i, 5, 29) * size;
    const y = hash2d(i, 7, 31) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(60,60,60,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural cedar/birch frosted wood texture for the board frame */
export function createWoodFrameTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4c657e';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const shade = Math.sin(y * 0.12) * 8 + (hash2d(1, y, 41) - 0.5) * 14;
    const r = Math.min(255, Math.max(0, 68 + shade));
    const g = Math.min(255, Math.max(0, 94 + shade));
    const b = Math.min(255, Math.max(0, 120 + shade));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 3);
  }

  // Subtle frost streaks
  for (let i = 0; i < 36; i++) {
    const x = hash2d(i, 3, 53) * size;
    const y = hash2d(i, 8, 59) * size;
    ctx.fillStyle = 'rgba(224,242,254,0.09)';
    ctx.fillRect(x, y, 40 + hash2d(i, 9, 61) * 50, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Soft radial contact shadow decal texture */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(28, 58, 92, 0.55)');
  grad.addColorStop(0.55, 'rgba(38, 72, 110, 0.24)');
  grad.addColorStop(1, 'rgba(38, 72, 110, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/** Soft glowing snowflake particle sprite */
export function createSnowflakeSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 1, half, half, half - 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(240,250,255,0.82)');
  grad.addColorStop(1, 'rgba(220,240,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half - 2, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Sky dome vertical gradient texture for crisp daylight vs magical aurora twilight */
export function createSkyGradientTexture(mood: 'day' | 'aurora'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (mood === 'day') {
    grad.addColorStop(0.0, '#4d97d6');
    grad.addColorStop(0.32, '#8ac6ee');
    grad.addColorStop(0.56, '#cce8f8');
    grad.addColorStop(0.7, '#eef4f8');
    grad.addColorStop(0.78, '#d8ebf6');
    grad.addColorStop(1.0, '#b9daf0');
  } else {
    grad.addColorStop(0.0, '#07152e');
    grad.addColorStop(0.28, '#0d274d');
    grad.addColorStop(0.52, '#17446d');
    grad.addColorStop(0.68, '#28647f');
    grad.addColorStop(0.8, '#163556');
    grad.addColorStop(1.0, '#0c203a');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Engraved white emblem decal rendered onto the top face of each 3D block */
export function createBlockEmblemTexture(
  emblem: 'snowflake' | 'diamond' | 'star' | 'wave' | 'crystal' | 'fish' | 'golden_fish',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  if (emblem === 'golden_fish') {
    // Warm golden medallion behind fish
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    rg.addColorStop(0, 'rgba(255, 248, 196, 0.96)');
    rg.addColorStop(0.62, 'rgba(255, 200, 52, 0.85)');
    rg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    // Cute stylized fish silhouette
    ctx.save();
    ctx.translate(cx - 2, cy);
    ctx.fillStyle = '#fff9e6';
    ctx.strokeStyle = '#9a5400';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tail fin
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(31, -12);
    ctx.lineTo(31, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#3b1d00';
    ctx.beginPath();
    ctx.arc(-14, -3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (emblem === 'snowflake') {
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -30);
        ctx.moveTo(0, -19);
        ctx.lineTo(-9, -25);
        ctx.moveTo(0, -19);
        ctx.lineTo(9, -25);
        ctx.stroke();
        ctx.restore();
      }
    } else if (emblem === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 28);
      ctx.lineTo(cx + 24, cy);
      ctx.lineTo(cx, cy + 28);
      ctx.lineTo(cx - 24, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (emblem === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 29 : 13;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (emblem === 'wave') {
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy + 4);
      ctx.bezierCurveTo(cx - 12, cy - 22, cx + 10, cy + 28, cx + 28, cy + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 12);
      ctx.bezierCurveTo(cx - 8, cy - 30, cx + 12, cy + 12, cx + 24, cy - 10);
      ctx.stroke();
    } else if (emblem === 'crystal') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 30);
      ctx.lineTo(cx + 21, cy - 10);
      ctx.lineTo(cx + 15, cy + 26);
      ctx.lineTo(cx - 15, cy + 26);
      ctx.lineTo(cx - 21, cy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (emblem === 'fish') {
      ctx.beginPath();
      ctx.ellipse(cx - 6, cy, 19, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy);
      ctx.lineTo(cx + 27, cy - 11);
      ctx.lineTo(cx + 27, cy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
