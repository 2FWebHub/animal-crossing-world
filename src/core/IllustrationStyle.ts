import * as THREE from 'three';
import { applyWorldCurve, worldCurveUniforms } from './WorldCurve';

/**
 * Exact warm chocolate-brown ink color sampled from Zhubao's LINE stickers.
 */
export const INK_COLOR = 0x472a1c;

let cachedGradientMap: THREE.DataTexture | null = null;

/**
 * Soft 4-step pastel toon ramp: keeps shadows bright, cozy, and storybook-like.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;

  const tones = new Uint8Array([
    158, 152, 148, 255,
    198, 194, 190, 255,
    232, 230, 226, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(tones, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

export function createToonMaterial(
  params: THREE.MeshToonMaterialParameters,
  curved = true
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    gradientMap: getToonGradientMap(),
    ...params,
  });
  return curved ? applyWorldCurve(mat) : mat;
}

export function createCurvedBasicMaterial(
  params: THREE.MeshBasicMaterialParameters
): THREE.MeshBasicMaterial {
  return applyWorldCurve(new THREE.MeshBasicMaterial(params));
}

const outlineMatCache = new Map<string, THREE.ShaderMaterial>();

function getOutlineMaterial(
  thickness: number,
  colorHex: number,
  curved: boolean
): THREE.ShaderMaterial {
  const key = `${thickness.toFixed(4)}_${colorHex}_${curved ? 'c' : 'f'}`;
  const existing = outlineMatCache.get(key);
  if (existing) return existing;

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(colorHex) },
      uCurveOrigin: worldCurveUniforms.uCurveOrigin,
      uCurveStrength: curved ? worldCurveUniforms.uCurveStrength : { value: 0 },
    },
    vertexShader: `
      uniform float uThickness;
      uniform vec3 uCurveOrigin;
      uniform float uCurveStrength;
      void main() {
        vec3 dir = length(position) > 0.0001 ? normalize(position) : normal;
        vec3 offsetDir = normalize(mix(normal, dir, 0.28));
        vec3 displaced = position + offsetDir * uThickness;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vec2 curveDelta = worldPos.xz - uCurveOrigin.xz;
        worldPos.y -= dot(curveDelta, curveDelta) * uCurveStrength;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });

  outlineMatCache.set(key, mat);
  return mat;
}

/**
 * Attaches a crisp warm-brown inverted-hull illustration outline as a child of a mesh.
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 0.042,
  colorHex = INK_COLOR,
  curved = true
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(thickness, colorHex, curved));
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.renderOrder = -1;
  mesh.add(outline);
  return outline;
}

/**
 * Soft fuzzy plush / pastel crayon canvas texture (used on Zhubao's peach hoodie & foliage).
 */
export function createPlushTexture(
  baseHex = '#ffd4c2',
  highlightHex = '#ffece3',
  shadowHex = '#f2b8a2'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.2 + Math.random() * 2.6;
    ctx.fillStyle = Math.random() > 0.48 ? highlightHex : shadowHex;
    ctx.globalAlpha = 0.24 + Math.random() * 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zhubao's iconic white pajama shorts with tiny blue & yellow flowers.
 */
export function createFloralShortsTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfaf7';
  ctx.fillRect(0, 0, size, size);

  const drawTinyFlower = (cx: number, cy: number, petalCol: string, centerCol: string, r: number) => {
    ctx.fillStyle = petalCol;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  };

  const grid = 6;
  const step = size / grid;
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const ox = (row % 2) * (step * 0.45);
      const cx = (col * step + ox + step * 0.35) % size;
      const cy = row * step + step * 0.5;
      if ((row + col) % 2 === 0) {
        drawTinyFlower(cx, cy, '#72a8d8', '#ffd166', 5.2);
      } else {
        drawTinyFlower(cx, cy, '#ffd972', '#f29e4c', 4.4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.8, 1.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted storybook pastel meadow grass texture with watercolor washes & grass tufts.
 */
export function createPaintedGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#97d875';
  ctx.fillRect(0, 0, size, size);

  const tiles = 8;
  const step = size / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const alt = (r + c) % 2 === 0;
      ctx.fillStyle = alt ? '#a2df81' : '#8dcf6d';
      ctx.fillRect(c * step, r * step, step, step);
    }
  }

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 4 + Math.random() * 14;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 250, 215, 0.14)' : 'rgba(98, 168, 72, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(71, 120, 56, 0.35)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 75; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 7);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3.5, y - 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hand-painted creamy peach-beige beach sand texture.
 */
export function createPaintedSandTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fae7c6';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 360; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 7;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 252, 240, 0.32)' : 'rgba(232, 198, 152, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(130, 92, 62, 0.25)';
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Storybook scalloped shingle roof texture parameterized by color.
 */
export function createScallopRoofTexture(
  lightHex = '#f4908e',
  darkHex = '#ea7977'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offset;
      const cy = r * rowH;
      ctx.fillStyle = (r + c) % 2 === 0 ? lightHex : darkHex;
      ctx.beginPath();
      ctx.arc(cx, cy, colW * 0.52, 0, Math.PI);
      ctx.fill();

      ctx.strokeStyle = 'rgba(71, 42, 28, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, colW * 0.52, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.35, 0.35);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Cute storybook striped awning texture (for general store & bakery cafe!).
 */
export function createStripedAwningTexture(
  stripeA = '#7cc4e8',
  stripeB = '#fffaf2'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const stripes = 8;
  const w = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * w, 0, w, size);
  }
  ctx.strokeStyle = 'rgba(71, 42, 28, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= stripes; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w, 0);
    ctx.lineTo(i * w, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
