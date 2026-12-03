// =====================================================================
//  DADOS DO NEGÓCIO: edita só este ficheiro para mudar textos, sabores,
//  tamanhos, preços, cores do bolo 3D e contactos. O resto do site lê daqui.
//  Valores marcados com "TODO: confirmar" são provisórios.
// =====================================================================

export const business = {
  name: 'Matheus Marinho',
  nameScript: 'Cake', // parte do nome em letra caligráfica
  slogan: 'Paixão em forma de doce.', // TODO: confirmar slogan
  tagline: 'Confeitaria artesanal por encomenda · Braga',
  city: 'Braga, Portugal',

  // WhatsApp: indicativo do país + número, só dígitos (sem + nem espaços)
  whatsapp: '351932721931',
  phoneDisplay: '+351 932 721 931',
  instagram: 'matheusmarinhocake',

  leadTimeHours: 48, // antecedência mínima das encomendas

  // Entrega: por agora só levantamento
  pickupOnly: true,
  pickupNote: 'Levantamento em Braga. A morada é enviada na confirmação.', // TODO: confirmar
  delivery: {
    available: false, // TODO: confirmar se há entregas
    area: 'Braga e arredores', // TODO: confirmar
    fee: null, // TODO: confirmar
  },
};

// ---------------------------------------------------------------------
//  Anatomia do bolo (etiquetas do efeito de scroll)
//  layer: 'sponge' = massa, 'filling' = recheio de brigadeiro, 'caramel' = creme de caramelo
// ---------------------------------------------------------------------
export const anatomy = {
  titleStart: 'Anatomia do',
  titleScript: 'bolo',
  labels: [
    { layer: 'sponge', title: 'Massa de cacau', note: 'fofinha e bem escura' },
    { layer: 'filling', title: 'Brigadeiro meio amargo', note: 'cremoso, feito no tacho' },
    { layer: 'caramel', title: 'Creme de caramelo', note: 'dourado e aveludado' },
  ],
};

// Cores do bolo 3D na versão "Anatomia" (bolo da foto)
export const heroCake = {
  sponge: '#2e1a10',
  filling: '#4a2617',
  caramel: '#c89b6d',
};

export const about = {
  title: 'Feito à mão, uma encomenda de cada vez.',
  // TODO: confirmar história (texto provisório)
  paragraphs: [
    'O Matheus aprendeu a confeitar na cozinha da família, entre tachos de brigadeiro e bolos de domingo.',
    'Em Braga, transformou essa paixão numa confeitaria por encomenda: cada bolo é feito à mão, com massas fofinhas, recheios generosos e ingredientes escolhidos a dedo.',
  ],
  photo: '/images/confeiteiro',
  photoAlt: 'O confeiteiro Matheus Marinho a coar o creme na cozinha',
};

// Galeria (fotos em public/images; o site usa as versões .webp)
export const gallery = [
  {
    src: '/images/bolo-15-camadas',
    caption: 'Bolo de camadas de chocolate',
    alt: 'Fatia de bolo de chocolate de 15 camadas, com recheio cremoso e granulado de chocolate no topo',
  },
  { src: '/images/bolo-cenoura-brigadeiro', alt: 'Bolo de cenoura com brigadeiro' },
  { src: '/images/bolo-floresta-negra', alt: 'Floresta Negra' },
  { src: '/images/cheesecake-basca', alt: 'Cheesecake Basca' },
  { src: '/images/bolo-personalizado-flores', alt: 'Bolo personalizado com flores em pasta de açúcar' },
  { src: '/images/bolo-personalizado-panela', alt: 'Bolo personalizado em pasta de açúcar' },
  { src: '/images/bolo-tematico', alt: 'Bolo temático de aniversário' },
];

// ---------------------------------------------------------------------
//  "Monte o seu bolo": o configurador
//  color = cor da camada no bolo 3D
// ---------------------------------------------------------------------
export const sponges = [
  { id: 'chocolate', label: 'Chocolate', color: '#2e1a10' },
  { id: 'baunilha', label: 'Baunilha', color: '#e3c48a' },
  { id: 'coco', label: 'Coco', color: '#efe2c6' },
  { id: 'mesclada', label: 'Mesclada', color: '#8a5a36' },
  { id: 'red-velvet', label: 'Red Velvet', color: '#8e1620' },
  { id: 'especiarias', label: 'Especiarias', color: '#93592e' },
];

export const maxFillings = 2;

// color = cor base do creme no bolo 3D
// line  = cor de uma linha fina e lisa a meio da camada de recheio (geleia, Nutella…) (opcional)
export const fillings = [
  { id: 'brig-leite', label: 'Brigadeiro de chocolate ao leite', color: '#6b3e26' },
  { id: 'brig-meio-amargo', label: 'Brigadeiro meio amargo', color: '#4a2617' },
  {
    id: 'ninho-morangos',
    label: 'Ninho com morangos',
    color: '#f4ebd6', // creme pérola
    line: '#e07a8b', // linha de geleia de morango
    options: ['Geleia de morango', 'Morango fresco'], // o cliente escolhe uma
  },
  { id: 'tres-leites', label: '3 leites', color: '#f1e3c4' },
  { id: 'cocada-abacaxi', label: 'Cocada de abacaxi', color: '#eed37e' },
  { id: 'doce-leite-coco', label: 'Doce de leite com coco', color: '#c89660' },
  { id: 'doce-leite-ameixa', label: 'Doce de leite com ameixa', color: '#a16843' },
  { id: 'brig-maracuja', label: 'Brigadeiro de maracujá', color: '#f0be2a' },
  { id: 'ninho-nutella', label: 'Ninho com Nutella', color: '#ead8b8', line: '#5a3220' }, // base mais quente + linha de Nutella
  { id: 'mousse-chocolate', label: 'Mousse de chocolate', color: '#5a3320' },
  { id: 'ninho-geleia-morango', label: 'Creme de Ninho com geleia de morango', color: '#f4ebd6', line: '#e07a8b' },
];

// Cobertura: no configurador o bolo fica semi-naked (buttercream fino e raspado nas laterais, topo liso)
// colorBySponge: cor do buttercream conforme a massa (ex.: massa de chocolate → buttercream de chocolate)
export const toppings = [
  { id: 'buttercream', label: 'Buttercream', color: '#f3e6cf', colorBySponge: { chocolate: '#6b4430' } },
];

// Decoração do topo (passo a seguir à cobertura)
export const decorations = [
  { id: 'lisa', label: 'Lisa', color: '#f3e6cf', default: true }, // topo liso com rebordo de buttercream em espiral
  { id: 'granulado', label: 'Granulado de chocolate', color: '#3b2014' },
  { id: 'morangos', label: 'Morangos frescos', color: '#c7283c' },
  {
    id: 'personalizada',
    label: 'Personalizada (sob consulta)',
    color: '#c89b6d',
    note: 'Decoração temática combinada pelo WhatsApp',
  },
];

// Cores dos elementos 3D da decoração
export const decorationColors = {
  strawberryBase: '#c8102e', // vermelho junto ao cálice
  strawberryMid: '#e0344a', // a meio
  strawberryTip: '#e9566a', // ponta ligeiramente mais clara
  strawberryCut: '#f4a6b2', // interior das metades (rosa-claro)
  strawberryCore: '#fff3f1', // centro mais branco
  strawberryLeaf: '#3e7d3a', // cálice e pé
};

export const pricePerKg = 35; // euros

// diameter em cm; o bolo 3D muda de escala conforme o tamanho
export const sizes = [
  { id: '10', diameter: 10, slices: 7, kg: 1, price: 35 },
  { id: '15', diameter: 15, slices: 12, kg: 1.5, price: 52.5 },
  { id: '20', diameter: 20, slices: 18, kg: 2, price: 70 },
  { id: '25', diameter: 25, slices: 30, kg: 3, price: 105 },
  { id: '30', diameter: 30, slices: 45, kg: 4, price: 140 },
];

export const priceNote = 'Valor estimado com base em 35 €/kg. O valor final é confirmado pelo WhatsApp.';

// ---------------------------------------------------------------------
//  Outros produtos
// ---------------------------------------------------------------------
export const otherProducts = [
  {
    name: 'Cheesecake Basca',
    description: 'Queimada por fora, cremosa por dentro.', // TODO: confirmar
    image: '/images/cheesecake-basca-2',
    price: 'Preço sob consulta',
  },
  {
    name: 'Bolos personalizados',
    description: 'Em pasta de açúcar, desenhados para a tua festa.', // TODO: confirmar
    image: '/images/bolo-personalizado',
    price: 'Sob consulta',
  },
];

export const howTo = [
  { title: 'Monta o teu bolo', text: 'Escolhe massa, recheios e tamanho aqui no site.' },
  { title: 'Marca a data', text: 'Com pelo menos 48 h de antecedência.' },
  { title: 'Levanta em Braga', text: 'Confirmamos tudo pelo WhatsApp.' },
];

// ---------------------------------------------------------------------
//  Cursos na Hotmart
//  cover: cores da capa desenhada no site (fundo, texto, destaque)
// ---------------------------------------------------------------------
export const courses = {
  eyebrow: 'Aprende com o Matheus',
  titleStart: 'Os livros do',
  titleScript: 'confeiteiro',
  lead: 'As receitas e técnicas da casa, explicadas passo a passo para fazeres em tua casa.',
  items: [
    {
      title: 'O Livro dos',
      titleScript: 'Bolos',
      description: 'Massas fofinhas, recheios e montagem de bolos de camadas, do jeito que faço na confeitaria.', // TODO: confirmar
      price: '18,00 €', // preço na Hotmart (IVA incluído)
      url: 'https://pay.hotmart.com/B108218337M?bid=1794796544898',
      cover: { bg: '#3b2416', fg: '#f5ede3', accent: '#c89b6d' },
    },
    {
      title: 'O Livro do',
      titleScript: 'Buttercream',
      description: 'Buttercream liso, estável e saboroso: receitas, pontos e acabamentos para bolos de festa.', // TODO: confirmar
      price: '15,89 €', // preço na Hotmart (IVA incluído)
      url: 'https://pay.hotmart.com/S103673021W?bid=1767610095547',
      cover: { bg: '#f3e6d2', fg: '#3b2416', accent: '#6b3e26' },
    },
  ],
};
