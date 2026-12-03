import { defineConfig } from 'vite';

// Acrescenta <link rel="modulepreload"> para os chunks carregados por import dinâmico
// (Three.js + bolo 3D, GSAP, ScrollTrigger, Lenis). Assim começam a descarregar logo com o HTML,
// em paralelo com o JS principal, em vez de só depois de ele correr.
// Com prefers-reduced-motion o site usa a versão leve, por isso aí não pré-carrega.
function preloadDynamicChunks() {
  return {
    name: 'preload-dynamic-chunks',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        const files = new Set();
        const add = (fileName) => {
          const chunk = bundle[fileName];
          if (!chunk || chunk.type !== 'chunk' || chunk.isEntry || files.has(fileName)) return;
          files.add(fileName);
          chunk.imports.forEach(add);
        };
        Object.values(bundle).forEach((c) => c.type === 'chunk' && c.isDynamicEntry && add(c.fileName));
        // preload das 2 fontes principais (títulos e texto), para o texto aparecer já com a fonte certa
        const fontTags = Object.values(bundle)
          .filter((a) => a.type === 'asset' && /(playfair-display-latin-wght-normal|inter-latin-wght-normal).*\.woff2$/.test(a.fileName))
          .map((a) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${a.fileName}`, crossorigin: '' },
            injectTo: 'head-prepend',
          }));
        const tags = [...files].map((f) => ({
          tag: 'link',
          attrs: {
            rel: 'modulepreload',
            href: `/${f}`,
            crossorigin: '',
            media: '(prefers-reduced-motion: no-preference)',
          },
          injectTo: 'head',
        }));
        return { html, tags: [...fontTags, ...tags] };
      },
    },
  };
}

export default defineConfig({
  plugins: [preloadDynamicChunks()],
  build: {
    // o Three.js (~140 KB gzip) já está num ficheiro à parte, carregado em paralelo e sem bloquear a primeira pintura
    chunkSizeWarningLimit: 700,
  },
});
