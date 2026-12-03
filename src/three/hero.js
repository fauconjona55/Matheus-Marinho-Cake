import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildLayerCake } from './layercake.js';
import { createParticles } from './particles.js';
import { softDot } from './utils.js';

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Cede a vez ao browser entre etapas pesadas (a página continua a responder enquanto o bolo se constrói)
export const yieldToMain = () =>
  globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0));

// Pontos de vista da câmara
// halfW: meia-largura que tem de caber (desktop / telemóvel); halfH: meia-altura
const KEYS = [
  { dist: 7.4, elev: 17, ty: 1.0, halfW: 1.85, halfWm: 1.9, halfH: 1.55 }, // hero
  { dist: 5.8, elev: 13, ty: 1.05, halfW: 1.7, halfWm: 1.8, halfH: 1.35 }, // aproximação
  { dist: 9.2, elev: 8, ty: 1.55, halfW: 1.75, halfWm: 2.55, halfH: 2.75 }, // anatomia (explode)
];

/**
 * Cena 3D do bolo (um único renderer/contexto WebGL para o site todo).
 * state: objeto partilhado com o scroll (explode, cam, center, shrink)
 * lowPower: perfil leve (telemóvel ou aparelho fraco)
 * labels: [{ index }] camadas a etiquetar
 * onLabels(pts): recebe, por etiqueta, { xl, xr, y } em píxeis (bordas esquerda/direita do bolo)
 * onFirstFrame(): o primeiro frame já está no ecrã
 * onHostFrame(el): o bolo já foi desenhado (e confirmado) dentro da caixa el do configurador
 * onContextLost() / onContextRestored(): o browser tirou / devolveu o contexto WebGL
 * Assíncrona: constrói a cena aos bocados, sem bloquear a página.
 */
export async function createHero({
  canvas,
  context, // contexto WebGL2 já criado no canvas (o main.js testa-o no arranque)
  lowPower,
  state,
  colors,
  decoColors,
  labels,
  onLabels,
  onFirstFrame,
  onHostFrame,
  onContextLost,
  onContextRestored,
  stageEl,
}) {
  performance.mark('hero:create-start');
  const hi = !lowPower;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: hi,
    alpha: true,
    powerPreference: 'high-performance',
  });
  // telemóvel: no máximo 1,5 (ecrãs de 3x gastariam 4x mais píxeis sem diferença visível a este tamanho)
  let dpr = Math.min(window.devicePixelRatio || 1, hi ? 2 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  if (hi) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  const scene = new THREE.Scene();
  // reflexos de ambiente: só no PC (no telemóvel obrigaria a compilar e renderizar um mapa extra)
  let envRT = null;
  if (hi) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.32;
    pmrem.dispose();
  }
  await yieldToMain();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  // ---- luz de janela: quente e lateral ----
  scene.add(new THREE.HemisphereLight('#fff3e3', '#8c6a4e', hi ? 0.85 : 1.15)); // sem mapa de ambiente, um pouco mais de luz
  const key = new THREE.DirectionalLight('#ffe0bb', 3.4);
  key.position.set(-6, 4.2, 2.6);
  if (hi) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -3.2;
    sc.right = sc.top = 3.2;
    sc.near = 1;
    sc.far = 20;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 4;
  }
  scene.add(key);
  const fill = new THREE.DirectionalLight('#fff1e2', 0.5);
  fill.position.set(5, 2, 4);
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffd9b0', 1.2);
  rim.position.set(3, 3, -5);
  scene.add(rim);

  // ---- palco ----
  const stage = new THREE.Group();
  scene.add(stage);
  const cake = await buildLayerCake({ quality: hi ? 'high' : 'low', colors, decoColors, yieldToMain });
  stage.add(cake.group);

  // sombra de contacto (textura suave, sem custo de sombras em tempo real)
  const blobTex = softDot(128, 0, '59,36,22');
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.32, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = -0.075;
  stage.add(blob);

  let ground = null;
  if (hi) {
    ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: 0.12 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.072;
    ground.receiveShadow = true;
    stage.add(ground);
  }

  const particles = createParticles(hi ? 46 : 16);
  scene.add(particles.mesh);
  await yieldToMain();

  // ---- rato / giroscópio ----
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    ptr.tx = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  let beta0 = null;
  const onOrient = (e) => {
    if (e.gamma == null) return;
    if (beta0 == null) beta0 = e.beta;
    ptr.tx = clamp(e.gamma / 25, -1, 1);
    ptr.ty = clamp((e.beta - beta0) / 25, -1, 1);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('deviceorientation', onOrient, { passive: true });
  const askGyro = () => {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().catch(() => {});
  };
  window.addEventListener('touchend', askGyro, { once: true, passive: true });

  // ---- tamanho e enquadramento ----
  let W = 1, H = 1;
  let host = null; // null = ecrã inteiro (hero); elemento = caixa do configurador
  const homeParent = canvas.parentNode;
  // retângulo da área do bolo no hero (.hero-stage), relativo ao ecrã fixo do hero
  const stageRect = { x: 0, y: 0, w: 1, h: 1, ok: false };
  function measureStage() {
    if (!stageEl) return;
    const r = stageEl.getBoundingClientRect();
    const pin = stageEl.offsetParent?.getBoundingClientRect() || { left: 0, top: 0 };
    stageRect.x = r.left - pin.left;
    stageRect.y = r.top - pin.top;
    stageRect.w = Math.max(1, r.width);
    stageRect.h = Math.max(1, r.height);
    stageRect.ok = r.width > 0 && r.height > 0;
  }
  function resize() {
    W = Math.max(1, host ? host.clientWidth : window.innerWidth);
    H = Math.max(1, host ? host.clientHeight : window.innerHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    measureStage();
  }
  resize();
  window.addEventListener('resize', resize);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => host && resize()) : null;

  // muda o canvas (e o bolo) para dentro de outro elemento, sem criar um segundo contexto WebGL
  function attach(el) {
    if (el === host) return;
    if (host) ro?.unobserve(host);
    host = el || null;
    (host || homeParent).appendChild(canvas);
    canvas.classList.toggle('in-box', !!host);
    if (host) ro?.observe(host);
    hostChecks = 0;
    hostConfirmed = false;
    resize();
  }

  // Confirma que o bolo foi mesmo desenhado na caixa: lê o píxel do centro logo a seguir a desenhar
  // (o bolo está centrado na caixa). Se o browser não desenhar nada (contexto em mau estado,
  // browsers internos), a caixa fica com a foto real em vez de ficar vazia.
  let hostChecks = 0;
  let hostConfirmed = false;
  const px = new Uint8Array(4);
  const sizeV = new THREE.Vector2();
  function checkHost() {
    hostChecks++;
    if (hostChecks < 2 || hostChecks > 30 || hostChecks % 2) return; // 2.º frame em diante, de 2 em 2, até 30
    const gl = renderer.getContext();
    renderer.getDrawingBufferSize(sizeV);
    try {
      gl.readPixels(Math.floor(sizeV.x / 2), Math.floor(sizeV.y * 0.45), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    } catch {
      return;
    }
    if (px[3] > 0 && !gl.isContextLost()) {
      hostConfirmed = true;
      const el = host;
      requestAnimationFrame(() => !destroyed && !lost && host === el && onHostFrame?.(el));
    }
  }

  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const camTarget = new THREE.Vector3();
  function keyAt(c) {
    const i = Math.min(1, Math.floor(c));
    const f = ease(clamp(c - i, 0, 1));
    const a = KEYS[i], b = KEYS[i + 1];
    const o = {};
    for (const k in a) o[k] = lerp(a[k], b[k], f);
    return o;
  }

  function placeCamera() {
    const aspect = W / H;
    if (host) {
      // configurador: bolo centrado na caixa, com folga para o maior tamanho
      const dist = Math.max(1.72 / tanHalf, 2.0 / (tanHalf * aspect));
      const el = THREE.MathUtils.degToRad(15);
      camTarget.set(0, 0.9, 0);
      camera.position.set(0, 0.9 + Math.sin(el) * dist, Math.cos(el) * dist);
      camera.lookAt(camTarget);
      camera.clearViewOffset();
      return;
    }
    const k = keyAt(clamp(state.cam, 0, 2));
    const wide = aspect > 1.15;
    const c = ease(clamp(state.center, 0, 1));
    const sh = ease(clamp(state.shrink, 0, 1));
    // desktop: no hero o bolo ocupa a metade direita; na anatomia fica ao centro com etiquetas dos dois lados
    const frac = wide ? lerp(0.46, 0.5, c) : 1;
    const need = (wide ? k.halfW : k.halfWm) / (tanHalf * aspect * frac);
    // telemóvel/ecrã quadrado: no hero o bolo só pode usar a parte de baixo do ecrã
    const hfrac = wide ? 1 : lerp(0.5, 1, c);
    let dist = Math.max(k.dist, need, k.halfH / (tanHalf * hfrac));

    let ox, oy;
    if (wide) {
      ox = lerp(-0.24 * W, 0, c);
      oy = lerp(-0.03 * H, -0.07 * H, c);
    } else {
      ox = lerp(0, 0.24 * W, c);
      oy = lerp(-0.25 * H, -0.06 * H, c);
    }

    // início (antes do scroll): o bolo cabe exatamente na área .hero-stage,
    // a mesma onde estão o placeholder e a foto de reserva, para não haver salto
    const b = stageRect.ok ? 1 - ease(clamp(state.cam, 0, 1)) : 0;
    if (b > 0) {
      const fitDist = Math.max(1.5 / (tanHalf * (stageRect.h / H)), 1.9 / (tanHalf * aspect * (stageRect.w / W)));
      dist = lerp(dist, fitDist, b);
      ox = lerp(ox, W / 2 - (stageRect.x + stageRect.w / 2), b);
      oy = lerp(oy, H / 2 - (stageRect.y + stageRect.h / 2), b);
    }

    const el = THREE.MathUtils.degToRad(k.elev);
    camTarget.set(0, k.ty, 0);
    camera.position.set(0, k.ty + Math.sin(el) * dist, Math.cos(el) * dist);
    camera.lookAt(camTarget);

    ox = lerp(ox, 0, sh);
    oy = lerp(oy, 0.1 * H, sh);
    camera.setViewOffset(W, H, ox, oy, W, H);
  }

  // ---- etiquetas (posição no ecrã das bordas das camadas) ----
  const tmp = new THREE.Vector3();
  const pts = labels.map(() => ({ xl: 0, xr: 0, y: 0 }));
  function project(x, y) {
    tmp.set(x, y, 0);
    stage.localToWorld(tmp);
    tmp.project(camera);
    return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H];
  }
  function projectLabels() {
    const r = cake.radius * cake.cake.scale.x * 1.03;
    labels.forEach((l, i) => {
      const y = cake.layerCenter(l.index);
      const [xr, yr] = project(r, y);
      const [xl] = project(-r, y);
      pts[i].xr = xr;
      pts[i].xl = xl;
      pts[i].y = yr;
    });
    onLabels?.(pts);
  }

  // ---- ciclo de animação ----
  const clock = new THREE.Timer();
  let t = 0, spin = 0.4, frames = 0, slowAcc = 0, slowN = 0, running = false;
  let ready = false; // shaders compilados
  let lost = false; // contexto WebGL perdido
  let destroyed = false;
  let firstFrameDone = false;

  function tick() {
    clock.update();
    const dt = Math.min(clock.getDelta(), 0.1);
    t += dt;
    frames++;

    // vigia de desempenho: se o aparelho não aguenta, baixa a resolução (nunca desiste do 3D)
    if (frames > 40 && slowN < 100) {
      slowAcc += dt;
      slowN++;
      if (slowN === 100 && slowAcc / slowN > 1 / 24 && dpr > 1) {
        dpr = 1;
        renderer.setPixelRatio(1);
        resize();
      }
    }

    ptr.x = lerp(ptr.x, ptr.tx, 0.05);
    ptr.y = lerp(ptr.y, ptr.ty, 0.05);

    // no configurador o bolo está inteiro e sem encolher
    const ex = host ? 0 : ease(clamp(state.explode, 0, 1));
    const sh = host ? 0 : ease(clamp(state.shrink, 0, 1));

    spin += dt * lerp(0.13, 0.04, ex);
    cake.group.rotation.y = spin + ptr.x * 0.4;
    stage.rotation.x = ptr.y * 0.08;
    stage.rotation.z = -ptr.x * 0.03;

    cake.setExplode(ex);
    cake.update(dt);
    if (ground) ground.material.opacity = 0.12 * (1 - sh);
    blob.material.opacity = 0.32 * (1 - sh);

    stage.scale.setScalar(lerp(1, 0.3, sh));
    stage.position.y = sh * 1.6;
    particles.material.opacity = 0.9 * (1 - sh);
    particles.mesh.visible = !host && sh < 0.99;

    particles.update(t, dt);
    placeCamera();
    renderer.render(scene, camera);
    if (host && !hostConfirmed) checkHost();
    // as etiquetas só existem com o bolo aberto (anatomia): fora disso, não mexe no DOM a cada frame
    if (!host && state.explode > 0.001) projectLabels();

    // primeiro frame desenhado: avisa no frame seguinte (já está no ecrã), para o crossfade começar
    if (!firstFrameDone) {
      firstFrameDone = true;
      performance.mark('hero:first-render');
      requestAnimationFrame(() => {
        if (destroyed || lost) return;
        performance.mark('hero:first-frame-visible');
        onFirstFrame?.();
      });
    }
  }

  function start() {
    if (running || destroyed || lost || !ready) return;
    running = true;
    clock.reset?.();
    renderer.setAnimationLoop(tick);
  }
  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }
  // pausa com o separador oculto
  const onVis = () => (document.hidden ? stop() : state.active !== false && start());
  document.addEventListener('visibilitychange', onVis);

  // contexto WebGL perdido (comum em telemóveis com pouca memória): pausa e avisa;
  // quando o browser o devolve, o main.js recria a cena num canvas novo
  const onLost = (e) => {
    e.preventDefault(); // pede ao browser para devolver o contexto
    performance.mark('hero:context-lost');
    lost = true;
    stop();
    onContextLost?.();
  };
  const onRestored = () => {
    performance.mark('hero:context-restored');
    onContextRestored?.();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stop();
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('deviceorientation', onOrient);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    ro?.disconnect();
    try {
      cake.dispose();
      particles.dispose();
      blobTex.dispose();
      envRT?.dispose();
      renderer.dispose();
    } catch (err) {
      console.warn(err); // com o contexto perdido, libertar recursos pode falhar: não é grave
    }
  }

  if (import.meta.env.DEV) window.__hero = { camera, stage, state, cake, renderer };

  // compila os shaders antes do primeiro frame (em paralelo, sem bloquear a página),
  // para não haver travões na primeira interação
  performance.mark('hero:create-end'); // geometria, texturas e cena prontas
  placeCamera();
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
  } catch (err) {
    console.warn(err);
  }
  if (!destroyed && !lost) {
    performance.mark('hero:compiled');
    ready = true;
    tick();
    if (state.active !== false) start();
  }

  return {
    setActive(on) {
      state.active = on;
      on ? start() : stop();
    },
    setColors: (c) => cake.setColors(c),
    setLook: (look) => cake.setLook(look),
    setScale: (s) => cake.setScale(s),
    attach,
    get host() {
      return host;
    },
    destroy,
  };
}
