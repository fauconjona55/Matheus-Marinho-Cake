import { business, sponges, fillings, toppings, decorations, sizes, maxFillings, priceNote, heroCake } from './data.js';
import { waLink } from './sections.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
const fmtDate = (iso) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};
const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Primeiro dia permitido: o dia seguinte a "agora + antecedência" (garante sempre ≥ 48 h)
function minDate() {
  const d = new Date(Date.now() + business.leadTimeHours * 3600e3);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  return d;
}

// Escala do bolo 3D conforme o diâmetro (10 cm pequeno, 30 cm grande)
const scaleFor = (size) => 0.55 + ((size.diameter - 10) / 20) * 0.5;

// Desenho do bolo à escala para os cartões de tamanho
function sizeDrawing(size) {
  const maxD = sizes[sizes.length - 1].diameter;
  const w = 26 + (size.diameter / maxD) * 70;
  const x = (100 - w) / 2;
  const h = 30;
  const y = 44 - h;
  const stripes = [0.25, 0.5, 0.75].map((f) => `<rect x="${x}" y="${y + h * f - 1.6}" width="${w}" height="3.2" class="sd-fill" />`).join('');
  return `<svg viewBox="0 0 100 52" class="size-drawing" aria-hidden="true">
    <ellipse cx="50" cy="47" rx="${w / 2 + 9}" ry="3.6" class="sd-board" />
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" class="sd-sponge" />
    ${stripes}
    <rect x="${x}" y="${y - 2.5}" width="${w}" height="4" rx="2" class="sd-top" />
  </svg>`;
}

export function initConfigurator({ onChange }) {
  const form = $('.config-form');
  const state = {
    sponge: null,
    fillings: [],
    fillingOption: {},
    topping: toppings[0].id,
    decoration: (decorations.find((d) => d.default) || decorations[0]).id,
    size: null,
    people: null,
    date: '',
    fulfilment: 'levantamento',
    name: '',
    notes: '',
  };

  // ---------- opções ----------
  const chip = (group, type, item) => `
    <label class="chip">
      <input type="${type}" name="${group}" value="${item.id}" />
      <span><i class="swatch" style="--c:${item.color}"></i>${item.label}</span>
    </label>`;
  $('[data-group="sponge"]').innerHTML = sponges.map((s) => chip('sponge', 'radio', s)).join('');
  $('[data-group="fillings"]').innerHTML = fillings.map((f) => chip('fillings', 'checkbox', f)).join('');
  $('[data-group="topping"]').innerHTML = toppings.map((t) => chip('topping', 'radio', t)).join('');
  $('[data-group="decoration"]').innerHTML = decorations.map((d) => chip('decoration', 'radio', d)).join('');
  $(`[name="decoration"][value="${state.decoration}"]`).checked = true;
  $('[data-bind="maxFillings"]').textContent = `até ${maxFillings}`;
  $(`[name="topping"][value="${state.topping}"]`).checked = true;

  $('[data-group="size"]').innerHTML = sizes
    .map(
      (s) => `
    <label class="size-card">
      <input type="radio" name="size" value="${s.id}" />
      <span class="size-body">
        ${sizeDrawing(s)}
        <strong>${s.diameter} cm</strong>
        <span>até ${s.slices} fatias</span>
        <span>aprox. ${String(s.kg).replace('.', ',')} kg</span>
        <b>${eur.format(s.price)}</b>
      </span>
    </label>`
    )
    .join('');

  const fulfilOpts = [
    { id: 'levantamento', label: 'Levantamento', enabled: true },
    { id: 'entrega', label: 'Entrega', enabled: business.delivery.available },
  ];
  $('[data-group="fulfilment"]').innerHTML = fulfilOpts
    .map(
      (o) => `<label class="toggle-opt${o.enabled ? '' : ' disabled'}">
        <input type="radio" name="fulfilment" value="${o.id}" ${o.id === state.fulfilment ? 'checked' : ''} ${o.enabled ? '' : 'disabled'} />
        <span>${o.label}</span></label>`
    )
    .join('');
  $('.fulfil-hint').textContent = business.delivery.available
    ? `Entregas em ${business.delivery.area}${business.delivery.fee ? ` (+${eur.format(business.delivery.fee)})` : ''}.`
    : `De momento só levantamento. ${business.pickupNote}`;

  const dateEl = $('#date');
  const min = minDate();
  dateEl.min = toISO(min);
  $('.date-hint').textContent = `Precisamos de ${business.leadTimeHours} h: a primeira data livre é ${fmtDate(toISO(min))}.`;

  // ---------- recheios: máximo e sub-opção (geleia ou fruta) ----------
  function syncFillingLimit() {
    const full = state.fillings.length >= maxFillings;
    $$('[name="fillings"]').forEach((i) => {
      i.disabled = full && !i.checked;
      i.closest('.chip').classList.toggle('disabled', i.disabled);
    });
    const sub = $('.sub-options');
    const withOpts = state.fillings.map((id) => fillings.find((f) => f.id === id)).filter((f) => f.options);
    sub.hidden = !withOpts.length;
    sub.innerHTML = withOpts
      .map(
        (f) => `<div class="sub-option"><span>${f.label}:</span>
        ${f.options
          .map(
            (o, i) => `<label class="toggle-opt"><input type="radio" name="opt-${f.id}" value="${o}"
              ${(state.fillingOption[f.id] || f.options[0]) === o ? 'checked' : ''} ${i === 0 && !state.fillingOption[f.id] ? '' : ''}/><span>${o}</span></label>`
          )
          .join('')}</div>`
      )
      .join('');
    withOpts.forEach((f) => (state.fillingOption[f.id] ||= f.options[0]));
  }

  // ---------- sugestão de tamanho pelo nº de pessoas ----------
  function suggest(people) {
    const el = $('.suggest');
    if (!people || people < 1) {
      el.textContent = '';
      return;
    }
    const fit = sizes.find((s) => s.slices >= people);
    if (fit) {
      el.innerHTML = `Para ${people} ${people === 1 ? 'pessoa' : 'pessoas'} sugerimos <strong>${fit.diameter} cm</strong> (até ${fit.slices} fatias).`;
      setSize(fit.id);
    } else {
      const big = sizes[sizes.length - 1];
      el.innerHTML = `Para ${people} pessoas, o maior (${big.diameter} cm) dá ${big.slices} fatias. Fala connosco no WhatsApp para um bolo maior.`;
      setSize(big.id);
    }
  }
  function setSize(id) {
    state.size = id;
    const input = $(`[name="size"][value="${id}"]`);
    if (input) input.checked = true;
    update(true);
  }

  // ---------- resumo, preço e cores ----------
  const get = {
    sponge: () => sponges.find((s) => s.id === state.sponge),
    fillings: () => state.fillings.map((id) => fillings.find((f) => f.id === id)),
    topping: () => toppings.find((t) => t.id === state.topping),
    size: () => sizes.find((s) => s.id === state.size),
    decoration: () => decorations.find((d) => d.id === state.decoration),
  };
  const fillingName = (f) => (f.options ? `${f.label} (${(state.fillingOption[f.id] || f.options[0]).toLowerCase()})` : f.label);

  function summaryHTML() {
    const s = get.sponge();
    const fs = get.fillings();
    const t = get.topping();
    const z = get.size();
    const row = (k, v) => `<div class="sum-row"><dt>${k}</dt><dd>${v || '<span class="muted">por escolher</span>'}</dd></div>`;
    return `
      <h3>O teu bolo</h3>
      <dl>
        ${row('Massa', s?.label)}
        ${row('Recheio', fs.length ? fs.map(fillingName).join(' + ') : '')}
        ${row('Cobertura', t?.label)}
        ${row('Decoração', get.decoration()?.label)}
        ${get.decoration()?.note ? `<div class="sum-row sum-note-row"><dt></dt><dd>${get.decoration().note}</dd></div>` : ''}
        ${row('Tamanho', z ? `${z.diameter} cm · até ${z.slices} fatias · ≈ ${String(z.kg).replace('.', ',')} kg` : '')}
        ${row('Data', state.date ? fmtDate(state.date) : '')}
        ${row('Entrega', state.fulfilment === 'entrega' ? 'Entrega' : 'Levantamento')}
      </dl>
      <div class="sum-total"><span>Preço estimado</span><strong>${z ? eur.format(z.price) : '—'}</strong></div>
      <p class="sum-note">${priceNote}</p>`;
  }

  // Aspeto do bolo 3D a partir das escolhas (semi-naked, com buttercream e decoração)
  const DECO_3D = { lisa: 'lisa', granulado: 'granulado', morangos: 'morangos', personalizada: 'nenhuma' };
  function cakeLook() {
    const spongeId = state.sponge || 'chocolate';
    const sponge = get.sponge()?.color || heroCake.sponge;
    const fs = get.fillings();
    const fallback = fillings.find((f) => f.id === 'brig-meio-amargo');
    const A = fs[0] || fallback;
    const B = fs[1] || A;
    const f = (x) => ({ color: x.color, line: x.line || null });
    const top = get.topping();
    const cream = top.colorBySponge?.[spongeId] || top.color;
    return {
      sponge,
      fillings: [f(A), f(B), f(A), f(B), f(A)],
      coatColor: cream,
      top: cream,
      deco: DECO_3D[state.decoration] || 'lisa',
    };
  }
  let lastScale = scaleFor(sizes[2]);

  // user = true quando a mudança vem de uma escolha do cliente
  function update(user = false) {
    $$('.summary').forEach((el) => (el.innerHTML = summaryHTML()));
    const z = get.size();
    $('.stage-price').textContent = z ? eur.format(z.price) : '';
    lastScale = z ? scaleFor(z) : scaleFor(sizes[2]);
    // bolo 3D (aplicado pelo main.js)
    onChange?.(user);
    // legenda sobre a foto real (aparece só quando não há 3D): as escolhas em texto
    const parts = [
      get.sponge()?.label && `Massa ${get.sponge().label.toLowerCase()}`,
      get.fillings().length && get.fillings().map(fillingName).join(' + '),
      get.decoration()?.label && `Decoração ${get.decoration().label.toLowerCase()}`,
      z && `${z.diameter} cm`,
    ].filter(Boolean);
    $('.stage-caption').innerHTML = parts.length
      ? `<small>O teu bolo</small>${parts.map((p) => `<span>${p}</span>`).join('')}`
      : '<small>O teu bolo</small><span>Escolhe a massa e os recheios</span>';
  }

  // ---------- eventos ----------
  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'sponge') state.sponge = t.value;
    else if (t.name === 'fillings') {
      state.fillings = $$('[name="fillings"]:checked').map((i) => i.value);
      syncFillingLimit();
    } else if (t.name.startsWith('opt-')) state.fillingOption[t.name.slice(4)] = t.value;
    else if (t.name === 'topping') state.topping = t.value;
    else if (t.name === 'decoration') state.decoration = t.value;
    else if (t.name === 'size') state.size = t.value;
    else if (t.name === 'fulfilment') state.fulfilment = t.value;
    else if (t.name === 'date') state.date = t.value;
    clearError();
    update(true);
  });
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.name === 'people') suggest(parseInt(t.value, 10));
    if (t.name === 'name') state.name = t.value;
    if (t.name === 'notes') state.notes = t.value;
    if (t.name === 'date') {
      state.date = t.value;
      update(true);
    }
  });

  const errEl = $('.form-error');
  const clearError = () => (errEl.textContent = '');
  function validate() {
    if (!state.sponge) return ['Escolhe a massa.', '[name="sponge"]'];
    if (!state.fillings.length) return ['Escolhe pelo menos um recheio.', '[name="fillings"]'];
    if (!state.size) return ['Escolhe o tamanho.', '[name="size"]'];
    if (!state.date) return ['Escolhe a data.', '#date'];
    if (state.date < dateEl.min) return [`A data tem de ser a partir de ${fmtDate(dateEl.min)} (${business.leadTimeHours} h de antecedência).`, '#date'];
    if (!state.name.trim()) return ['Diz-nos o teu nome.', '#name'];
    return null;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      errEl.textContent = err[0];
      const el = $(err[1]);
      // telemóvel: o passo fica logo por baixo da caixa fixa (scroll-margin-top no CSS), nunca tapado por ela
      const narrow = matchMedia('(max-width: 900px)').matches;
      el?.closest('fieldset')?.scrollIntoView({ behavior: 'smooth', block: narrow ? 'start' : 'center' });
      setTimeout(() => el?.focus({ preventScroll: true }), 400);
      return;
    }
    const z = get.size();
    const lines = [
      'Olá! Gostaria de encomendar um bolo:',
      '',
      `• Massa: ${get.sponge().label}`,
      `• Recheio${state.fillings.length > 1 ? 's' : ''}: ${get.fillings().map(fillingName).join(' + ')}`,
      `• Cobertura: ${get.topping().label}`,
      `• Decoração: ${get.decoration().label}${get.decoration().note ? ` — ${get.decoration().note.charAt(0).toLowerCase()}${get.decoration().note.slice(1)}` : ''}`,
      `• Tamanho: ${z.diameter} cm (aprox. ${String(z.kg).replace('.', ',')} kg)`,
      `• Fatias: até ${z.slices}`,
      `• Preço estimado: ${eur.format(z.price)}`,
      `• Data: ${fmtDate(state.date)}`,
      `• ${state.fulfilment === 'entrega' ? 'Entrega' : 'Levantamento em Braga'}`,
      `• Nome: ${state.name.trim()}`,
    ];
    if (state.notes.trim()) lines.push(`• Observações: ${state.notes.trim()}`);
    lines.push('', 'Fico a aguardar a confirmação. Obrigado!');
    window.open(waLink(lines.join('\n')), '_blank', 'noopener');
  });

  syncFillingLimit();
  update();

  return { refresh: () => update(false), getLook: cakeLook, getScale: () => lastScale };
}
