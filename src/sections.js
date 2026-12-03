import { business, about, gallery, otherProducts, howTo, courses } from './data.js';

const $ = (s, el = document) => el.querySelector(s);

export const waLink = (text) => `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(text)}`;

// <picture> com WebP (800 / 1600 px), lazy loading e placeholder se a foto faltar
export function picture(base, alt, { sizes = '(max-width: 700px) 92vw, 33vw', eager = false, cls = '' } = {}) {
  return `<picture class="photo ${cls}">
    <source type="image/webp" srcset="${base}-800.webp 800w, ${base}.webp 1600w" sizes="${sizes}" />
    <img src="${base}.jpg" alt="${alt}" ${eager ? '' : 'loading="lazy"'} decoding="async" width="800" height="1000"
      onerror="this.parentNode.classList.add('missing')" />
  </picture>`;
}

const icons = {
  cake: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 40h30M11 40V25h26v15M11 31c4 3 8-3 13 0s9 3 13 0M16 25v-6h16v6M24 19v-6M24 13c-2-2-2-5 0-7 2 2 2 5 0 7Z"/></svg>',
  calendar: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="11" width="32" height="29" rx="4"/><path d="M8 19h32M16 7v8M32 7v8M17 29l5 5 9-10"/></svg>',
  bag: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 17h28l-2 23H12L10 17ZM18 17v-3a6 6 0 0 1 12 0v3"/><path d="M19 28c2 3 8 3 10 0"/></svg>',
  insta: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>',
};

export function renderSections() {
  // ---- Sobre ----
  $('#sobre').innerHTML = `
    <div class="about-grid">
      <div class="about-photo reveal">${picture(about.photo, about.photoAlt, { sizes: '(max-width: 800px) 92vw, 42vw' })}
        <span class="about-badge"><i class="script">feito à mão</i></span>
      </div>
      <div class="about-text reveal">
        <p class="eyebrow">Sobre o confeiteiro</p>
        <h2 id="sobre-title" class="section-title">${about.title.replace('uma encomenda', '<i class="script">uma encomenda</i>')}</h2>
        ${about.paragraphs.map((p) => `<p>${p}</p>`).join('')}
        <p class="signature"><i class="script">${business.name}</i></p>
      </div>
    </div>`;

  // ---- Galeria ----
  $('.gallery-grid').innerHTML = gallery
    .map(
      (g, i) => `
    <figure class="tilt-card reveal" style="--d:${i * 80}ms">
      <div class="tilt-inner">
        ${picture(g.src, g.alt)}
        <span class="glare" aria-hidden="true"></span>
      </div>
      <figcaption>${g.caption ?? g.alt}</figcaption>
    </figure>`
    )
    .join('');

  // ---- Outros produtos ----
  $('.others-grid').innerHTML = otherProducts
    .map(
      (p, i) => `
    <article class="other-card tilt-card reveal" style="--d:${i * 90}ms">
      <div class="tilt-inner">
        ${picture(p.image, p.name, { sizes: '(max-width: 700px) 92vw, 30vw' })}
        <span class="glare" aria-hidden="true"></span>
      </div>
      <div class="other-body">
        <h3>${p.name}</h3>
        <p>${p.description}</p>
        <div class="other-foot">
          <span class="price-tag">${p.price}</span>
          <a class="btn btn-small btn-ghost" target="_blank" rel="noopener"
             href="${waLink(`Olá! Gostaria de saber o preço de: ${p.name}.`)}">Pedir orçamento</a>
        </div>
      </div>
    </article>`
    )
    .join('');

  // ---- Cursos (Hotmart) ----
  $('.courses-grid').innerHTML = courses.items
    .map(
      (c, i) => `
    <article class="course tilt-card reveal" style="--d:${i * 120}ms">
      <a class="book tilt-inner" href="${c.url}" target="_blank" rel="noopener"
         style="--bg:${c.cover.bg};--fg:${c.cover.fg};--ac:${c.cover.accent}"
         aria-label="${c.title} ${c.titleScript}: comprar na Hotmart">
        <span class="book-spine" aria-hidden="true"></span>
        <span class="book-cover">
          <small>Matheus Marinho</small>
          <span class="book-title">${c.title}<i class="script">${c.titleScript}</i></span>
          <span class="book-rule" aria-hidden="true"></span>
        </span>
        <span class="glare" aria-hidden="true"></span>
      </a>
      <div class="course-body">
        <h3>${c.title} ${c.titleScript}</h3>
        <p>${c.description}</p>
        <div class="course-foot">
          <span class="course-price">${c.price}</span>
          <a class="btn btn-small" href="${c.url}" target="_blank" rel="noopener">Comprar na Hotmart</a>
        </div>
      </div>
    </article>`
    )
    .join('');

  // ---- Como encomendar ----
  const stepIcons = [icons.cake, icons.calendar, icons.bag];
  $('.howto-steps').innerHTML = howTo
    .map(
      (s, i) => `
    <li class="howto-step reveal" style="--d:${i * 160}ms">
      <span class="howto-icon">${stepIcons[i] || icons.cake}</span>
      <span class="howto-n">0${i + 1}</span>
      <h3>${s.title}</h3>
      <p>${s.text}</p>
    </li>`
    )
    .join('');

  const where = business.delivery.available
    ? `Entregas: ${business.delivery.area}`
    : business.pickupNote;
  $('.contact-row').innerHTML = `
    <a class="contact-card reveal" href="https://www.instagram.com/${business.instagram}/" target="_blank" rel="noopener">
      <span class="contact-ic">${icons.insta}</span>
      <span><small>Instagram</small><strong>@${business.instagram}</strong></span>
    </a>
    <a class="contact-card reveal" href="${waLink('Olá! Tenho uma dúvida sobre uma encomenda.')}" target="_blank" rel="noopener">
      <span class="contact-ic">${icons.phone}</span>
      <span><small>WhatsApp</small><strong>${business.phoneDisplay}</strong></span>
    </a>
    <div class="contact-card reveal">
      <span class="contact-ic">${icons.pin}</span>
      <span><small>${business.delivery.available ? 'Zona de entrega' : 'Levantamento'}</small><strong>${where}</strong></span>
    </div>`;

  // ---- Rodapé ----
  $('.site-footer').innerHTML = `
    <div class="footer-inner">
      <p class="footer-brand">${business.name} <i class="script">${business.nameScript}</i></p>
      <p class="footer-slogan">${business.slogan}</p>
      <nav class="footer-nav" aria-label="Rodapé">
        <a href="#sobre">Sobre</a><a href="#galeria">Galeria</a><a href="#monte">Monte o seu bolo</a><a href="#cursos">Cursos</a><a href="#como">Como encomendar</a>
      </nav>
      <p class="footer-meta">${business.city} · Encomendas com ${business.leadTimeHours} h de antecedência ·
        <a href="https://www.instagram.com/${business.instagram}/" target="_blank" rel="noopener">@${business.instagram}</a></p>
      <p class="footer-copy">© ${new Date().getFullYear()} ${business.name} ${business.nameScript}</p>
    </div>`;
}

// Inclinação 3D com brilho nos cartões (só com rato e sem reduced-motion)
export function initTilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.tilt-card').forEach((card) => {
    const inner = card.querySelector('.tilt-inner');
    let raf = 0;
    card.addEventListener('pointermove', (e) => {
      const r = inner.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        inner.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 10}deg) rotateY(${(x - 0.5) * 12}deg) scale(1.02)`;
        inner.style.setProperty('--gx', `${x * 100}%`);
        inner.style.setProperty('--gy', `${y * 100}%`);
        card.classList.add('tilting');
      });
    });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(raf);
      inner.style.transform = '';
      card.classList.remove('tilting');
    });
  });
}

// Aparecer ao entrar no ecrã (CSS; funciona nas duas versões)
export function initReveal() {
  const els = document.querySelectorAll('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.12, rootMargin: '0px 0px -5% 0px' }
  );
  els.forEach((el) => io.observe(el));
}
