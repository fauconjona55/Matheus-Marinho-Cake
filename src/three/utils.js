import * as THREE from 'three';

// Gerador pseudo-aleatório determinístico (o bolo sai sempre igual)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), xf), lerp(c(0, 1, 0), c(1, 1, 0), xf), yf),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), xf), lerp(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf
  );
}

export function fbm(x, y, z, oct = 3) {
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x * f, y * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s; // ~0..1
}

function canvasTex(size, draw, { srgb = true, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Textura de bolacha: grão, migalhas claras e escuras
export function crustTexture(size) {
  const r = rng(7);
  return canvasTex(
    size,
    (g, s) => {
      g.fillStyle = '#a3693c';
      g.fillRect(0, 0, s, s);
      const n = s * s * 0.05;
      const tones = ['#6e3f1d', '#87512a', '#b98250', '#d4a46a', '#5a321a', '#a36b3a', '#e2c08c'];
      for (let i = 0; i < n; i++) {
        g.fillStyle = tones[(r() * tones.length) | 0];
        g.globalAlpha = 0.35 + r() * 0.6;
        const rad = (0.4 + r() * r() * 2.6) * (s / 512);
        g.beginPath();
        g.arc(r() * s, r() * s, rad, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    },
    { repeat: [5, 1] }
  );
}

// Relevo muito subtil para o creme (marcas de espátula)
export function creamBump(size) {
  const r = rng(11);
  return canvasTex(
    size,
    (g, s) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        const y = r() * s;
        g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
        g.lineWidth = (1 + r() * 4) * (s / 256);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(s * 0.3, y + (r() - 0.5) * 6, s * 0.6, y + (r() - 0.5) * 6, s, y);
        g.stroke();
      }
      const n = s * s * 0.01;
      for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`;
        g.fillRect(r() * s, r() * s, 1, 1);
      }
    },
    { srgb: false, repeat: [3, 1] }
  );
}

// Sprite redondo e suave para partículas e sombra de contacto
export function softDot(size = 64, inner = 0.0, color = '255,255,255') {
  return canvasTex(
    size,
    (g, s) => {
      const grd = g.createRadialGradient(s / 2, s / 2, s * inner * 0.5, s / 2, s / 2, s / 2);
      grd.addColorStop(0, `rgba(${color},1)`);
      grd.addColorStop(0.45, `rgba(${color},0.55)`);
      grd.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    },
    { srgb: true }
  );
}

// Miolo de bolo: tons de cinza (a cor vem do material, para poder mudar de massa)
export function crumbTexture(size) {
  const r = rng(21);
  return canvasTex(
    size,
    (g, s) => {
      g.fillStyle = '#c8c8c8';
      g.fillRect(0, 0, s, s);
      const k = s / 512;
      // poros escuros
      for (let i = 0; i < s * s * 0.012; i++) {
        const v = 60 + r() * 90;
        g.fillStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.5})`;
        g.beginPath();
        g.ellipse(r() * s, r() * s, (0.6 + r() * r() * 3.2) * k, (0.5 + r() * 2) * k, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      // migalhas claras
      for (let i = 0; i < s * s * 0.01; i++) {
        const v = 215 + r() * 40;
        g.fillStyle = `rgba(${v},${v},${v},${0.3 + r() * 0.5})`;
        g.beginPath();
        g.arc(r() * s, r() * s, (0.4 + r() * 1.6) * k, 0, Math.PI * 2);
        g.fill();
      }
    },
    { repeat: [6, 1] }
  );
}

// Madeira clara para a tábua (anéis concêntricos no topo)
export function woodTexture(size) {
  const r = rng(5);
  return canvasTex(
    size,
    (g, s) => {
      g.fillStyle = '#dcbf96';
      g.fillRect(0, 0, s, s);
      const c = s / 2;
      for (let i = 0; i < 70; i++) {
        const rad = (i / 70) * c * 1.02 + (r() - 0.5) * 4;
        g.strokeStyle = r() > 0.5 ? 'rgba(160,112,62,0.22)' : 'rgba(255,240,215,0.25)';
        g.lineWidth = (1 + r() * 3) * (s / 512);
        g.beginPath();
        g.ellipse(c + (r() - 0.5) * 3, c + (r() - 0.5) * 3, rad, rad * (0.98 + r() * 0.04), r(), 0, Math.PI * 2);
        g.stroke();
      }
      for (let i = 0; i < s * 4; i++) {
        g.fillStyle = `rgba(120,80,40,${r() * 0.08})`;
        g.fillRect(r() * s, r() * s, 1, 1 + r() * 6);
      }
    },
    { repeat: [1, 1] }
  );
}

// Pele do morango: gradiente vertical (topo/cálice mais escuro, ponta mais clara) com
// sementes amarelo-claras. Mapeada na LatheGeometry: u = à volta, v = da ponta (0) ao topo (1).
// O canvas tem o topo do morango em cima (flipY da textura).
export function strawberryTexture(size = 256, colors = {}) {
  const r = rng(53);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, size);
  grd.addColorStop(0, colors.strawberryBase || '#c8102e'); // junto ao cálice
  grd.addColorStop(0.5, colors.strawberryMid || '#e0344a');
  grd.addColorStop(0.9, colors.strawberryTip || '#e9566a'); // ponta mais clara
  grd.addColorStop(1, colors.strawberryTip || '#e9566a');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  // sementes em fiadas desencontradas (sem emenda à volta), menos junto ao cálice e na ponta
  const k = size / 256;
  const rows = 11;
  const cols = 13;
  for (let j = 0; j < rows; j++) {
    const y = size * (0.13 + (j / (rows - 1)) * 0.76);
    for (let i = 0; i < cols; i++) {
      const x = ((i + (j % 2) * 0.5) / cols) * size + (r() - 0.5) * 4 * k;
      const yy = y + (r() - 0.5) * 4 * k;
      for (const dx of [-size, 0, size]) {
        // pequena covinha à volta da semente
        g.fillStyle = 'rgba(110, 0, 18, 0.28)';
        g.beginPath();
        g.ellipse(x + dx, yy, 3.4 * k, 4.4 * k, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = r() > 0.25 ? '#f6dd86' : '#ecc865';
        g.beginPath();
        g.ellipse(x + dx, yy, 1.5 * k, 2.3 * k, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Corte das metades: borda vermelha, interior rosa-claro e centro mais branco,
// desenhado com o próprio perfil do morango (a UV da face do corte é a caixa do perfil).
export function strawberryCutTexture(size = 128, colors = {}, profile, halfW, height) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const px = (x) => ((x + halfW) / (2 * halfW)) * size;
  const py = (y) => (1 - y / height) * size;
  const shapePath = (scale) => {
    // perfil encolhido para o centro do corte (para desenhar as zonas interiores)
    const cy = height * 0.55;
    g.beginPath();
    profile.forEach(([x, y], i) => {
      const X = px(x * scale);
      const Y = py(cy + (y - cy) * scale);
      i ? g.lineTo(X, Y) : g.moveTo(X, Y);
    });
    for (let i = profile.length - 2; i > 0; i--) g.lineTo(px(-profile[i][0] * scale), py(cy + (profile[i][1] - cy) * scale));
    g.closePath();
  };
  g.fillStyle = colors.strawberryBase || '#c8102e';
  g.fillRect(0, 0, size, size);
  shapePath(0.86);
  g.fillStyle = colors.strawberryCut || '#f4a6b2';
  g.fill();
  // centro mais branco, alongado, com transição suave
  const grd = g.createRadialGradient(px(0), py(height * 0.58), 1, px(0), py(height * 0.58), size * 0.32);
  grd.addColorStop(0, colors.strawberryCore || '#fff3f1');
  grd.addColorStop(0.55, 'rgba(255, 236, 236, 0.55)');
  grd.addColorStop(1, 'rgba(255, 236, 236, 0)');
  g.save();
  shapePath(0.86);
  g.clip();
  g.setTransform(0.55, 0, 0, 1.15, px(0) * 0.45, -py(height * 0.58) * 0.15);
  g.fillStyle = grd;
  g.fillRect(0, 0, size * 2, size * 2);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
