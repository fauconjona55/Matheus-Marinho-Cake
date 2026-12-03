import './fonts.css';
import './style.css';
import './sections.css';
import { business, anatomy, heroCake, courses, decorationColors } from './data.js';
import { detect, createGLContext } from './capabilities.js';
import { renderSections, initTilt, initReveal } from './sections.js';
import { initConfigurator } from './configurator.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;

/* ---------- modo 3D ou leve (decidido logo no início) ---------- */
const caps = detect();
// Teste real ao WebGL logo no arranque, no próprio canvas do bolo: se o contexto não for criado
// (bloqueado pelo browser ou indisponível), vai direto para a reserva — sem esperar e sem descarregar o 3D.
let glContext = null;
if (caps.use3D) {
  glContext = createGLContext(document.getElementById('cake-canvas'), caps.lowPower);
  if (!glContext) caps.use3D = false;
}
root.classList.add(caps.use3D ? 'mode-3d' : 'mode-lite');

// O Three.js e as animações começam a descarregar já, antes de montar o resto da página
const libs3D = caps.use3D
  ? Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis'), import('./three/hero.js')])
  : null;
libs3D?.catch(() => {}); // o erro é tratado em setup3D

/* ---------- fotos de reserva (hero e configurador) ----------
   Só são descarregadas quando são precisas: sem WebGL, com reduced-motion, se o 3D
   ainda não estiver pronto aos 4 s (hero) ou quando o cliente chega ao configurador
   antes de o 3D estar pronto. Entram sempre com fade e saem com crossfade quando o 3D aparece. */
const heroStage = $('.hero-stage');
const configStage = $('#config-stage');
let liteOn = false; // versão leve definitiva (sem 3D)
let threeReady = false; // o primeiro frame 3D já está no ecrã

function loadPhoto(container, onIn) {
  const img = $('img', container);
  if (!img || img.dataset.loading) return;
  img.dataset.loading = '1';
  const source = $('source', container);
  img.addEventListener('load', onIn, { once: true });
  if (source?.dataset.srcset) source.srcset = source.dataset.srcset;
  img.src = img.dataset.src;
}
const showHeroPhoto = () => loadPhoto($('.hero-fallback', heroStage), () => heroStage.classList.add('photo-in'));
const showStagePhoto = () => loadPhoto(configStage, () => configStage.classList.add('photo-in'));

// aos 4 s sem 3D, mostra a foto no hero, mas continua a carregar o 3D (depois faz crossfade)
// Se aos 4 s o 3D já estiver descarregado (só falta construir/desenhar, < 1 s), espera por ele até aos 7 s
// em vez de mostrar a foto por um instante e trocá-la logo a seguir.
let libsLoaded = false;
libs3D?.then(() => (libsLoaded = true));
let photoTimer = caps.use3D
  ? setTimeout(() => {
      if (threeReady) return;
      if (!libsLoaded) showHeroPhoto();
      else photoTimer = setTimeout(() => !threeReady && showHeroPhoto(), 3000);
    }, Math.max(0, 4000 - performance.now()))
  : 0;

// configurador: a caixa nunca fica vazia. A foto real é carregada sempre que o cliente se aproxima
// (com ou sem 3D) e fica por baixo; só sai quando o 3D confirmar que desenhou dentro da caixa (.three-in).
// Se o 3D não arrancar ali (contexto perdido, browsers internos do WhatsApp/Instagram), a foto fica.
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        showStagePhoto();
        io.disconnect();
      }
    },
    { rootMargin: '300px 0px' }
  );
  io.observe(configStage);
} else {
  showStagePhoto();
}
const leaveBox = () => configStage.classList.remove('three-in');

/* ---------- textos vindos de data.js ---------- */
const binds = {
  name: business.name,
  nameScript: business.nameScript,
  slogan: business.slogan,
  tagline: business.tagline,
  lead: String(business.leadTimeHours),
  anatStart: anatomy.titleStart,
  anatScript: anatomy.titleScript,
  coursesEyebrow: courses.eyebrow,
  coursesTitle: courses.titleStart,
  coursesScript: courses.titleScript,
  coursesLead: courses.lead,
};
$$('[data-bind]').forEach((el) => {
  const v = binds[el.dataset.bind];
  if (v != null) el.textContent = v;
});

/* ---------- etiquetas da anatomia ---------- */
// índice da camada na pilha do bolo 3D (0 = massa de baixo)
const LAYER_INDEX = { sponge: 2, filling: 5, caramel: 9 };
const arrow = `<svg class="anat-arrow" viewBox="0 0 60 24" aria-hidden="true">
  <path d="M58 13C44 3 24 21 6 12" /><path d="M13 7 6 12l7 4.5" /></svg>`;
const pill = (l) => `<div class="pill"><strong>${l.title}</strong><em>${l.note}</em></div>`;

$('.anat-anchors').innerHTML = anatomy.labels
  .map((l, i) => `<div class="anat-anchor" data-i="${i}"><div class="anat-label">${arrow}${pill(l)}</div></div>`)
  .join('');
$('.anat-list').innerHTML = anatomy.labels.map((l) => `<li class="reveal">${pill(l)}</li>`).join('');

/* ---------- secções e configurador ---------- */
let hero = null;
let configIn = false; // o bolo 3D está na caixa do configurador?
let customised = false; // o cliente já mexeu no configurador?

// Aspeto do bolo da foto (hero): massa de cacau, brigadeiro, caramelo e granulado, sem buttercream
const heroLook = {
  sponge: heroCake.sponge,
  fillings: [heroCake.filling, heroCake.filling, heroCake.filling, heroCake.filling, heroCake.caramel].map((color) => ({ color })),
  top: '#2a160c',
  deco: 'granulado',
};

// O hero mantém o bolo da foto até o cliente escolher algo no configurador; a partir daí mostra as escolhas dele
let config = null;
function applyLook() {
  if (!hero || !config) return;
  if (configIn) {
    hero.setLook(config.getLook());
    hero.setScale(config.getScale());
  } else {
    hero.setLook(customised ? config.getLook() : heroLook);
    hero.setScale(1);
  }
}
// As secções abaixo do hero (sobre, galeria, configurador, cursos, rodapé) só são montadas depois
// da primeira pintura e aos bocados: o hero aparece logo e a página não fica bloqueada a montar
// conteúdo que ainda está fora do ecrã.
const nextTask = () => new Promise((r) => setTimeout(r, 0));
const afterFirstPaint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const pageReady = (async () => {
  await afterFirstPaint();
  renderSections();
  await nextTask();
  config = initConfigurator({
    onChange(user) {
      if (user) customised = true;
      applyLook();
    },
  });
  await nextTask();
  initReveal();
  initTilt();
  applyLook();
})();

/* ---------- cabeçalho ---------- */
const header = $('.site-header');
const onScrollHeader = () => header.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScrollHeader, { passive: true });
onScrollHeader();

/* ---------- versão leve (definitiva: sem WebGL, reduced-motion, ou contexto perdido sem volta) ---------- */
function setupLite() {
  if (liteOn) return;
  liteOn = true;
  clearTimeout(photoTimer);
  leaveBox();
  root.classList.remove('mode-3d', 'three-ready');
  root.classList.add('mode-lite');
  showHeroPhoto();
  initReveal();
}

async function setup3D() {
  const [{ gsap }, { ScrollTrigger }, { default: Lenis }, { createHero }] = await libs3D;
  if (liteOn) return;
  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  const headerH = () => header.offsetHeight;
  // links internos com scroll suave (por delegação: também apanha as secções montadas depois)
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target == null) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.6, offset: id === '#top' ? 0 : -headerH() + 1 });
  });

  const state = { explode: 0, cam: 0, center: 0, shrink: 0, active: true };
  const anchors = $$('.anat-anchor');
  const labelEls = $$('.anat-label');

  // desktop: etiquetas alternadas (direita, esquerda, direita); telemóvel: todas à direita
  let sides = [];
  const layoutSides = () => {
    const wide = innerWidth / innerHeight > 1.15;
    sides = labelEls.map((el, i) => {
      const left = wide && i % 2 === 1;
      el.classList.toggle('left', left);
      return left;
    });
  };
  layoutSides();
  window.addEventListener('resize', layoutSides);

  const triggers = [];
  let tl;
  // passa à versão leve de vez (só quando o 3D é mesmo impossível)
  const goLite = () => {
    if (liteOn) return;
    // a versão leve encurta a secção da anatomia: mantém o cliente no mesmo sítio do configurador
    const monte = $('#monte');
    const keep = configIn ? monte.getBoundingClientRect().top : null;
    try {
      hero?.attach(null);
    } catch {}
    hero?.destroy();
    hero = null;
    triggers.forEach((t) => t.kill());
    tl?.scrollTrigger?.kill();
    tl?.kill();
    gsap.set(['.hero-copy', '.hero-stage', '.anat-label', '.anat-title', '.exp-outro', '.scroll-hint', '#cake-layer'], {
      clearProps: 'all',
    });
    gsap.ticker.remove(raf);
    lenis.destroy();
    setupLite();
    ScrollTrigger.refresh();
    if (keep != null) window.scrollBy(0, monte.getBoundingClientRect().top - keep);
  };

  // o mesmo bolo 3D serve o hero e o configurador; só desenha quando um deles está no ecrã
  // (o ScrollTrigger diz quando cada secção entra/sai; com o separador oculto o hero.js pára sozinho)
  let heroIn = true;
  const syncActive = () => {
    if (!hero) return;
    if (!configIn) leaveBox();
    hero.attach(configIn ? configStage : null);
    applyLook();
    hero.setActive(heroIn || configIn);
  };

  // ---- coreografia do scroll (hero + anatomia) — funciona mesmo antes de o 3D estar pronto ----
  tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#experiencia',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      onToggle: (self) => {
        heroIn = self.isActive;
        syncActive();
      },
    },
  });
  tl.to('.scroll-hint', { autoAlpha: 0, duration: 0.3 }, 0)
    .to('.hero-copy', { autoAlpha: 0, y: -60, duration: 0.9, ease: 'power1.in' }, 0)
    .to('.hero-stage', { autoAlpha: 0, duration: 0.9 }, 0) // placeholder/foto saem ao fazer scroll
    .to(state, { cam: 1, duration: 1.2 }, 0)
    .to(state, { cam: 2, center: 1, duration: 1.2 }, 1.1)
    .to(state, { explode: 1, duration: 1.6 }, 1.8)
    .fromTo('.anat-title', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 2.1);
  labelEls.forEach((el, i) => {
    tl.fromTo(
      el,
      { autoAlpha: 0, scale: 0.9, yPercent: -50 },
      { autoAlpha: 1, scale: 1, yPercent: -50, duration: 0.5, ease: 'back.out(1.6)' },
      2.6 + i * 0.4
    );
  });
  tl.to(['.anat-label', '.anat-title'], { autoAlpha: 0, duration: 0.4, stagger: 0.06 }, 4.9)
    .to(state, { explode: 0, duration: 1 }, 5.1)
    .to(state, { shrink: 1, duration: 1.4 }, 5.9)
    .fromTo('.exp-outro', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 6.5)
    .to('#cake-layer', { autoAlpha: 0, duration: 0.5 }, 6.9)
    .to({}, { duration: 0.3 });

  // ---- configurador: o bolo entra na caixa ao lado das opções ----
  // IntersectionObserver (e não ScrollTrigger): não depende de posições calculadas no arranque.
  // As secções acima do configurador são montadas depois do 3D começar; com posições antigas
  // o bolo nunca chegava à caixa (era o que deixava a caixa vazia no telemóvel).
  const monteIO = new IntersectionObserver((entries) => {
    const e = entries[entries.length - 1];
    if (e.isIntersecting === configIn) return;
    configIn = e.isIntersecting;
    syncActive();
  });
  monteIO.observe($('#monte'));
  triggers.push({ kill: () => monteIO.disconnect() });

  // as secções montadas depois mudam a altura da página: recalcula o scroll da anatomia
  pageReady.then(() => ScrollTrigger.refresh());

  // ---- criação do bolo 3D (e recriação, se o browser devolver um contexto perdido) ----
  let restoreTimer = 0;
  const heroOptions = {
    stageEl: heroStage,
    lowPower: caps.lowPower,
    state,
    colors: { sponge: heroLook.sponge, fillings: heroLook.fillings.map((f) => f.color) },
    decoColors: decorationColors,
    labels: anatomy.labels.map((l) => ({ index: LAYER_INDEX[l.layer] })),
    onLabels(pts) {
      for (let i = 0; i < anchors.length; i++) {
        const p = pts[i];
        const x = sides[i] ? p.xl : p.xr;
        anchors[i].style.transform = `translate3d(${x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
    },
    onFirstFrame() {
      if (liteOn) return;
      threeReady = true;
      clearTimeout(photoTimer);
      root.classList.add('three-ready'); // crossfade: placeholder/foto saem, o canvas entra (0,6 s)
    },
    onHostFrame(el) {
      // o bolo já está desenhado dentro da caixa: crossfade da foto para o 3D
      if (el === configStage && configIn && !liteOn) configStage.classList.add('three-in');
    },
    onContextLost() {
      // o telemóvel tirou o contexto WebGL: mostra as fotos e espera que o browser o devolva
      threeReady = false;
      root.classList.remove('three-ready');
      leaveBox();
      showHeroPhoto();
      showStagePhoto();
      restoreTimer = setTimeout(goLite, 5000); // sem volta em 5 s: fica a versão com fotos
    },
    onContextRestored() {
      clearTimeout(restoreTimer);
      rebuild();
    },
  };

  async function build() {
    // deixa o browser pintar o placeholder antes de começar
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    if (liteOn) return;
    const canvas = $('#cake-canvas');
    // contexto já criado no arranque (ou, depois de uma perda, um novo no canvas novo)
    const context = glContext || createGLContext(canvas, caps.lowPower);
    glContext = null; // só serve uma vez
    if (!context) throw new Error('WebGL indisponível');
    hero = await createHero({ ...heroOptions, canvas, context });
    if (liteOn) {
      hero.destroy();
      hero = null;
      return;
    }
    syncActive(); // coloca o bolo no sítio certo (hero ou configurador) e aplica o aspeto atual
  }

  // recria a cena num canvas novo (o contexto antigo não é reaproveitado)
  async function rebuild() {
    if (liteOn) return;
    try {
      hero?.attach(null);
    } catch {}
    hero?.destroy();
    hero = null;
    const old = $('#cake-canvas');
    const fresh = document.createElement('canvas');
    fresh.id = 'cake-canvas';
    old.replaceWith(fresh);
    try {
      await build();
    } catch (err) {
      console.warn('Não foi possível recriar o 3D.', err);
      goLite();
    }
  }

  try {
    await build();
  } catch (err) {
    console.warn('3D indisponível, a usar a versão com fotos.', err);
    goLite();
  }
}

if (caps.use3D) {
  setup3D().catch((err) => {
    console.warn(err);
    setupLite();
  });
} else {
  setupLite();
}
