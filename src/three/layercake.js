import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, fbm, crumbTexture, woodTexture, strawberryTexture, strawberryCutTexture } from './utils.js';

// Medidas (unidades da cena)
export const R = 1.2; // raio das massas
const SPONGE_H = 0.25;
const FILL_H = 0.11;
const GAP = 0.13; // afastamento entre camadas no explode view
const BOARD_R = 1.68;
const BOARD_H = 0.07;

// Pilha de baixo para cima: S = massa, F = recheio (o 5.º recheio é o caramelo no bolo da foto)
const STACK = ['S', 'F', 'S', 'F', 'S', 'F', 'S', 'F', 'S', 'F', 'S'];
export const FILL_SLOTS = 5;

// Transições de cor e de decoração: ~0,4 s até ficar praticamente no valor final
const easeK = (dt) => 1 - Math.pow(0.0005, dt);

/* ---------------- massa: cilindro com bordas esfareladas ---------------- */
function spongeGeometry(seg, seed) {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.04, 0), new THREE.Vector2(R - 0.01, 0.015)];
  for (let i = 0; i <= 10; i++) p.push(new THREE.Vector2(R, 0.03 + (i / 10) * (SPONGE_H - 0.06)));
  p.push(new THREE.Vector2(R - 0.01, SPONGE_H - 0.012));
  p.push(new THREE.Vector2(R - 0.04, SPONGE_H));
  for (let i = 1; i <= 4; i++) p.push(new THREE.Vector2((R - 0.04) * (1 - i / 5), SPONGE_H));
  p.push(new THREE.Vector2(0, SPONGE_H));
  const g = new THREE.LatheGeometry(p, seg);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z);
    if ((v.y > SPONGE_H - 0.001 || v.y < 0.001) && r < R - 0.03) uv.setXY(i, v.x * 0.06 + 0.5, v.z * 0.36 + 0.5);
    if (r < 0.05) continue;
    const big = fbm(v.x * 4 + seed, v.y * 6, v.z * 4, 3) - 0.5;
    const crumb = fbm(v.x * 26 + seed, v.y * 26, v.z * 26, 2) - 0.5;
    const edge = r > R - 0.05 ? 1 : 0.15;
    const k = (r + (big * 0.045 + crumb * 0.028) * edge) / r;
    v.x *= k;
    v.z *= k;
    if (r > R - 0.06) v.y += crumb * 0.018;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/* ---------------- recheio: cremoso, a sair das bordas ---------------- */
function fillingGeometry(seg, seed) {
  const p = [new THREE.Vector2(0, 0), new THREE.Vector2(R - 0.03, 0)];
  const N = 10;
  for (let i = 1; i < N; i++) {
    const t = i / N;
    p.push(new THREE.Vector2(R - 0.03 + Math.sin(t * Math.PI) * 0.07, t * FILL_H));
  }
  p.push(new THREE.Vector2(R - 0.03, FILL_H));
  p.push(new THREE.Vector2(R * 0.5, FILL_H));
  p.push(new THREE.Vector2(0, FILL_H));
  const g = new THREE.LatheGeometry(p, seg);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z);
    if (r < R - 0.1) continue;
    const a = Math.atan2(v.x, v.z);
    // saliências irregulares à volta (o creme "escapa" mais nuns sítios)
    const bulge = fbm(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2, seed, 3);
    const mid = Math.sin((v.y / FILL_H) * Math.PI);
    const blob = fbm(Math.cos(a) * 7 + seed, Math.sin(a) * 7, v.y * 12, 2);
    const k = (r + ((bulge - 0.38) * 0.13 + (blob - 0.5) * 0.05) * mid + (fbm(v.x * 14, v.y * 30, v.z * 14, 2) - 0.5) * 0.014) / r;
    pos.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/* ---------------- linha de geleia/Nutella no meio do recheio (shader) ----------------
   Uma única faixa fina e contínua à volta da camada, a meia altura, com bordas suaves
   e uma ondulação muito leve. Calculada a partir da altura do vértice (sem textura),
   por isso fica sempre limpa e com ~15% da altura da camada. A cor e a intensidade
   são uniforms por material; todos os recheios partilham o mesmo programa de shader. */
function addCreamLine(mat) {
  const u = { uLineColor: { value: new THREE.Color('#ffffff') }, uLineAmount: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLineColor = u.uLineColor;
    shader.uniforms.uLineAmount = u.uLineAmount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFillY;\nvarying float vFillAng;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFillY = position.y;\nvFillAng = atan(position.x, position.z);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uLineColor;
        uniform float uLineAmount;
        varying float vFillY;
        varying float vFillAng;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float h = ${FILL_H.toFixed(4)};
          float center = h * 0.5 + h * 0.06 * sin(vFillAng * 3.0) + h * 0.03 * sin(vFillAng * 7.0 + 1.3);
          float halfW = h * 0.075;          // espessura total ~15% da camada
          float soft = h * 0.035;           // bordas suaves
          float d = abs(vFillY - center);
          float line = 1.0 - smoothstep(halfW - soft, halfW + soft, d);
          diffuseColor.rgb = mix(diffuseColor.rgb, uLineColor, line * uLineAmount);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'filling-line';
  return u;
}

/* ---------------- granulado no topo (instanciado) ---------------- */
function sprinkles(count, hi, rand) {
  const geo = new THREE.CapsuleGeometry(0.011, 0.042, 2, hi ? 6 : 4);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, transparent: true });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);
  const tones = ['#2a160c', '#3b2014', '#1d0e07', '#4a2a18'].map((c) => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    const rr = Math.sqrt(rand()) * (R - 0.01);
    const a = rand() * Math.PI * 2;
    const pile = rand() * rand();
    p.set(Math.sin(a) * rr, 0.012 + pile * 0.05 * (1 - (rr / R) ** 4), Math.cos(a) * rr);
    e.set(Math.PI / 2 + (rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.4, 'YXZ');
    q.setFromEuler(e);
    const sc = 0.85 + rand() * 0.3;
    m.compose(p, q, s.set(sc, sc, sc));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, tones[(rand() * tones.length) | 0]);
  }
  mesh.castShadow = hi;
  mesh.receiveShadow = hi;
  return mesh;
}

/* ---------------- instâncias que "crescem" (pedaços e morangos) ----------------
   Guarda posição/rotação/escala de cada instância e só recalcula as matrizes
   enquanto o fator de crescimento está a mudar. */
function growingInstances(geo, mat, items, castShadow) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.castShadow = castShadow;
  mesh.visible = false;
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  let last = -1;
  return {
    mesh,
    set(w) {
      if (Math.abs(w - last) < 0.002) return;
      last = w;
      mesh.visible = w > 0.01;
      if (!mesh.visible) return;
      const g = w * w * (3 - 2 * w); // smoothstep
      items.forEach((it, i) => {
        m.compose(it.p, it.q, s.copy(it.s).multiplyScalar(g));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------------- rebordo de buttercream em espiral (decoração "Lisa") ---------------- */
function rimGeometry(hi) {
  const tubular = hi ? 240 : 140;
  const radial = hi ? 10 : 7;
  const g = new THREE.TorusGeometry(R - 0.05, 0.045, radial, tubular);
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const theta = Math.atan2(v.z, v.x); // à volta do bolo
    c.set(Math.cos(theta) * (R - 0.05), 0, Math.sin(theta) * (R - 0.05)); // centro do tubo
    const d = v.clone().sub(c);
    const phi = Math.atan2(d.y, Math.hypot(d.x, d.z) * Math.sign(d.dot(c)));
    // espiral: o raio do tubo ondula a rodar à volta do anel (efeito de bico de pasteleiro)
    const k = 1 + 0.22 * Math.sin(theta * 46 + phi * 2);
    v.copy(c).add(d.multiplyScalar(k));
    v.y *= 1.15;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/* ---------------- morango ----------------
   Perfil (raio, altura) com a ponta em baixo (y = 0), afunilado, mais largo em cima e
   com ombros arredondados. Altura ~0,155 (cerca de 40% mais pequeno do que o anterior). */
const BERRY_H = 0.155;
const BERRY_PROFILE = [
  [0, 0],
  [0.01, 0.006],
  [0.022, 0.02],
  [0.036, 0.042],
  [0.05, 0.07],
  [0.06, 0.096],
  [0.065, 0.116],
  [0.064, 0.13],
  [0.056, 0.142],
  [0.04, 0.15],
  [0.018, 0.154],
  [0, BERRY_H],
];
const BERRY_W = 0.066; // raio máximo

// pele (inteira ou meia; a meia fica do lado x >= 0 e o corte é o plano x = 0)
function strawberryGeometry(hi, half = false) {
  const pts = BERRY_PROFILE.map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, hi ? 18 : 12, 0, half ? Math.PI : Math.PI * 2);
}

// face do corte das metades: o próprio perfil, espelhado, virado para -X
function strawberryCutGeometry() {
  const s = new THREE.Shape();
  BERRY_PROFILE.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  for (let i = BERRY_PROFILE.length - 2; i > 0; i--) s.lineTo(-BERRY_PROFILE[i][0], BERRY_PROFILE[i][1]);
  const g = new THREE.ShapeGeometry(s);
  // UV pela caixa do perfil (é assim que a textura do corte foi desenhada)
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + BERRY_W) / (2 * BERRY_W), pos.getY(i) / BERRY_H);
  g.rotateY(-Math.PI / 2); // normal para -X; o x da forma passa a z
  g.translate(-0.0005, 0, 0); // evita z-fighting com a pele
  return g;
}

// cálice em estrela (6 pontas, a cair ligeiramente sobre os ombros) + pé curtinho
function strawberryCalyxGeometry(hi) {
  const s = new THREE.Shape();
  const n = 6;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? 0.015 : 0.046;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const star = new THREE.ShapeGeometry(s, hi ? 3 : 1);
  star.rotateX(-Math.PI / 2);
  const pos = star.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    pos.setY(i, BERRY_H + 0.003 - r * r * 7); // pontas a cair
  }
  star.computeVertexNormals();
  const stem = new THREE.CylinderGeometry(0.0045, 0.0065, 0.022, 5);
  stem.translate(0, BERRY_H + 0.012, 0);
  const g = mergeGeometries([star.toNonIndexed(), stem.toNonIndexed()]);
  star.dispose();
  stem.dispose();
  return g;
}

/* ---------------- tábua de madeira ---------------- */
function board(hi) {
  const tex = woodTexture(hi ? 1024 : 512);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 });
  const side = new THREE.MeshStandardMaterial({ color: '#cfae82', roughness: 0.7 });
  const geo = new THREE.CylinderGeometry(BOARD_R, BOARD_R * 0.99, BOARD_H, hi ? 96 : 48);
  geo.translate(0, -BOARD_H / 2, 0);
  const mesh = new THREE.Mesh(geo, [side, top, side]);
  mesh.receiveShadow = true;
  mesh.castShadow = hi;
  return { mesh, dispose: () => [tex, top, side, geo].forEach((x) => x.dispose()) };
}

/**
 * Bolo de camadas.
 * colors = { sponge, fillings: [5 cores] } (aspeto inicial: o bolo da foto, com granulado)
 * decoColors = { strawberry, strawberryLeaf }
 */
// Assíncrona: cede a vez ao browser entre as partes pesadas (yieldToMain), para não bloquear a página.
export async function buildLayerCake({ quality = 'high', colors, decoColors = {}, yieldToMain = async () => {} }) {
  const hi = quality === 'high';
  const seg = hi ? 150 : 48; // telemóvel: cilindros com 48 segmentos
  const rand = rng(9);
  const crumb = crumbTexture(hi ? 512 : 256);
  const berryTex = strawberryTexture(hi ? 256 : 128, decoColors);
  const berryCutTex = strawberryCutTexture(hi ? 128 : 64, decoColors, BERRY_PROFILE, BERRY_W, BERRY_H);
  await yieldToMain();

  const spongeMat = new THREE.MeshStandardMaterial({
    color: colors.sponge,
    map: crumb,
    bumpMap: crumb,
    bumpScale: 2.2,
    roughness: 0.92,
  });
  const FillMat = hi ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const fillMats = colors.fillings.map(
    (c) =>
      new FillMat({
        color: c,
        roughness: 0.26,
        ...(hi ? { clearcoat: 0.45, clearcoatRoughness: 0.28 } : {}),
      })
  );
  const lineUniforms = fillMats.map((m) => addCreamLine(m));
  const ganacheMat = new FillMat({ color: '#2a160c', roughness: 0.32, ...(hi ? { clearcoat: 0.3 } : {}) });

  // buttercream do rebordo (a cor segue a cobertura escolhida)
  const rimMat = new THREE.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.5, transparent: true, opacity: 0 });
  // morangos: pele com gradiente e sementes (textura), corte rosa-claro, cálice verde
  const berryMat = new (hi ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({
    map: berryTex,
    roughness: 0.35,
    ...(hi ? { clearcoat: 0.35, clearcoatRoughness: 0.3 } : {}),
  });
  const berryCutMat = new THREE.MeshStandardMaterial({ map: berryCutTex, roughness: 0.5, side: THREE.DoubleSide });
  const leafMat = new THREE.MeshStandardMaterial({
    color: decoColors.strawberryLeaf || '#3e7d3a',
    roughness: 0.6,
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group(); // inclui a tábua
  const cake = new THREE.Group(); // só o bolo (é este que escala com o tamanho)
  group.add(cake);
  const b = board(hi);
  group.add(b.mesh);

  // geometrias partilhadas
  const berryGeo = strawberryGeometry(hi);
  const berryHalfGeo = strawberryGeometry(hi, true);
  const berryCutGeo = strawberryCutGeometry();
  const calyxGeo = strawberryCalyxGeometry(hi);

  const layers = [];
  const spongeGeos = [spongeGeometry(seg, 1.3), spongeGeometry(seg, 7.9), spongeGeometry(seg, 4.4)];
  await yieldToMain();
  let y = 0;
  let fi = 0;
  STACK.forEach((type, i) => {
    const holder = new THREE.Group();
    holder.userData.baseY = y;
    holder.position.y = y;
    let mesh;
    if (type === 'S') {
      mesh = new THREE.Mesh(spongeGeos[i % 3], spongeMat);
      mesh.rotation.y = rand() * Math.PI * 2;
      holder.userData.h = SPONGE_H;
      y += SPONGE_H;
    } else {
      mesh = new THREE.Mesh(fillingGeometry(seg, 2 + fi * 3.7), fillMats[fi]);
      holder.userData.slot = fi;
      holder.userData.h = FILL_H;
      fi++;
      y += FILL_H;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
    holder.userData.type = type;
    cake.add(holder);
    layers.push(holder);
  });


  // topo: camada fina (brigadeiro no hero; buttercream liso no configurador)
  const top = layers[layers.length - 1];
  const ganache = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.015, R - 0.005, 0.03, seg), ganacheMat);
  ganache.position.y = SPONGE_H + 0.012;
  ganache.receiveShadow = true;
  top.add(ganache);
  const topY = SPONGE_H + 0.027;

  // decoração: granulado (o bolo da foto)
  await yieldToMain();
  const spr = sprinkles(hi ? 2600 : 1040, hi, rand); // telemóvel: 40% do granulado do PC
  spr.position.y = SPONGE_H + 0.02;
  top.add(spr);

  // decoração: rebordo em espiral (Lisa)
  const rim = new THREE.Mesh(rimGeometry(hi), rimMat);
  rim.position.y = topY + 0.03;
  rim.castShadow = hi;
  rim.visible = false;
  top.add(rim);

  // decoração: morangos frescos
  // coroa de 7 junto à borda (5 inteiros + 2 metades) e 2 ao centro (1 inteiro + 1 metade)
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const tiltTowards = (a, angle) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), angle);
  const wholeItems = [];
  const halfItems = [];
  // inteiro, de pé, com a ponta enterrada no creme e o topo a inclinar para fora
  const addWhole = (x, z, a, lean, sc) => {
    const q = tiltTowards(a, lean).multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, rand() * Math.PI * 2));
    wholeItems.push({ p: new THREE.Vector3(x, topY - 0.035 * sc, z), q, s: new THREE.Vector3(sc, sc, sc) });
  };
  // metade de pé, com a ponta no creme e o corte virado para fora (a=direção radial),
  // a inclinar um pouco para trás para o interior rosa ficar à vista de lado
  const addHalf = (x, z, a, lean, sc) => {
    // a face do corte aponta para -X local: rodar a + 90° em Y põe-na virada para a direção a
    const q = tiltTowards(a, lean).multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, a + Math.PI / 2));
    halfItems.push({ p: new THREE.Vector3(x, topY - 0.035 * sc, z), q, s: new THREE.Vector3(sc, sc, sc) });
  };
  const BERRY_SCALE = 1.5; // tamanho dos morangos do topo
  const crownR = R - 0.26; // coroa junto à borda (recuada para os morangos maiores não saírem do topo)
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.35 + (rand() - 0.5) * 0.18;
    const rr = crownR + (rand() - 0.5) * 0.05;
    const x = Math.sin(a) * rr;
    const z = Math.cos(a) * rr;
    const sc = (0.92 + rand() * 0.18) * BERRY_SCALE;
    if (k === 1 || k === 4) addHalf(x, z, a + (rand() - 0.5) * 0.4, 0.28 + rand() * 0.12, sc);
    else addWhole(x, z, a, 0.18 + rand() * 0.2, sc);
  }
  addWhole(0.14, -0.1, 0.8, 0.08, 1.12 * BERRY_SCALE);
  addHalf(-0.2, 0.18, -0.6, 0.22, 1.05 * BERRY_SCALE);

  const wholeBodies = growingInstances(berryGeo, berryMat, wholeItems, hi);
  const wholeCalyx = growingInstances(calyxGeo, leafMat, wholeItems, false);
  const halfBodies = growingInstances(berryHalfGeo, berryMat, halfItems, hi);
  const halfCuts = growingInstances(berryCutGeo, berryCutMat, halfItems, false);
  const halfCalyx = growingInstances(calyxGeo, leafMat, halfItems, false);
  const berrySets = [wholeBodies, wholeCalyx, halfBodies, halfCuts, halfCalyx];
  berrySets.forEach((set) => top.add(set.mesh));
  await yieldToMain();


  const height = y + 0.06;

  /* ---------- aspeto alvo e valores atuais (tudo transita suavemente) ---------- */
  const col = (c) => new THREE.Color(c);
  const target = {
    sponge: col(colors.sponge),
    fill: colors.fillings.map((c) => ({ color: col(c), line: col('#ffffff'), lineAmt: 0 })),
    coatColor: col('#f3e6cf'), // cor do buttercream (topo e rebordo)
    top: col('#2a160c'),
    deco: { granulado: 1, lisa: 0, morangos: 0 },
  };
  const now = {
    fill: target.fill.map(() => ({ lineAmt: 0 })),
    deco: { granulado: 1, lisa: 0, morangos: 0 },
  };
  let targetScale = 1;

  return {
    group,
    cake,
    layers,
    height,
    radius: R,
    // y (local do bolo) do centro de uma camada, já com o explode aplicado
    layerCenter(i) {
      const l = layers[i];
      return (l.position.y + l.userData.h / 2) * cake.scale.y;
    },
    setExplode(ex) {
      layers.forEach((l, i) => (l.position.y = l.userData.baseY + i * GAP * ex));
    },
    // compatibilidade: só cores de massa e recheios
    setColors({ sponge, fillings }) {
      if (sponge) target.sponge.set(sponge);
      fillings?.forEach((c, i) => target.fill[i]?.color.set(c));
    },
    /**
     * Aspeto completo do bolo:
     * { sponge, fillings: [5 × { color, line? }], coatColor, top, deco: 'granulado'|'lisa'|'morangos'|'nenhuma' }
     * coatColor = cor do buttercream (rebordo); top = cor do topo. As laterais ficam naked.
     * line = cor da linha fina a meio do recheio (geleia, Nutella…)
     */
    setLook(look) {
      if (look.sponge) target.sponge.set(look.sponge);
      look.fillings?.forEach((f, i) => {
        const t = target.fill[i];
        if (!t) return;
        t.color.set(f.color);
        if (f.line) t.line.set(f.line);
        t.lineAmt = f.line ? 1 : 0;
      });
      if (look.coatColor) target.coatColor.set(look.coatColor);
      if (look.top) target.top.set(look.top);
      if (look.deco) for (const k in target.deco) target.deco[k] = k === look.deco ? 1 : 0;
    },
    setScale(s) {
      targetScale = s;
    },
    update(dt) {
      const k = easeK(dt);
      const lerp = THREE.MathUtils.lerp;
      spongeMat.color.lerp(target.sponge, k);
      fillMats.forEach((m, i) => {
        const t = target.fill[i];
        const n = now.fill[i];
        m.color.lerp(t.color, k);
        lineUniforms[i].uLineColor.value.lerp(t.line, k);
        n.lineAmt = lerp(n.lineAmt, t.lineAmt, k);
        lineUniforms[i].uLineAmount.value = n.lineAmt;
      });

      // topo: brigadeiro no hero, buttercream liso no configurador (as laterais ficam naked)
      ganacheMat.color.lerp(target.top, k);

      // decorações
      const d = now.deco;
      for (const key in d) d[key] = lerp(d[key], target.deco[key], k);
      spr.material.opacity = d.granulado;
      spr.visible = d.granulado > 0.01;
      rimMat.color.lerp(target.coatColor, k);
      rimMat.opacity = d.lisa;
      rim.visible = d.lisa > 0.01;
      berrySets.forEach((set) => set.set(d.morangos));

      const s = lerp(cake.scale.x, targetScale, k);
      cake.scale.set(s, s, s);
    },
    dispose() {
      group.traverse((o) => o.geometry?.dispose());
      [spongeMat, ganacheMat, rimMat, berryMat, berryCutMat, leafMat, ...fillMats, spr.material].forEach((m) => m.dispose());
      [crumb, berryTex, berryCutTex].forEach((t) => t.dispose());
      [berryGeo, berryHalfGeo, berryCutGeo, calyxGeo].forEach((g) => g.dispose());
      b.dispose();
    },
  };
}
