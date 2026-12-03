// Decide se o aparelho corre a versão 3D ou a versão leve (foto), e com que perfil de qualidade.
// Não cria nenhum contexto WebGL de teste: o único contexto do site é o do bolo 3D.
// Se o WebGL existir mas falhar ao criar o renderer, o hero.js lança um erro e o site passa à foto.
// Pede o contexto WebGL2 diretamente ao canvas do bolo (o mesmo que o Three.js vai usar,
// por isso continua a haver um só contexto). Devolve null se o WebGL estiver bloqueado
// (ex.: Brave com Shields, modo de bloqueio) ou indisponível — nesse caso o site vai logo para a reserva.
export function createGLContext(canvas, lowPower) {
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: !lowPower,
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl || gl.isContextLost()) return null;
    return gl;
  } catch {
    return null;
  }
}

export function detect() {
  const q = new URLSearchParams(location.search).get('3d'); // ?3d=off ou ?3d=on para testar
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = Math.min(innerWidth, innerHeight) < 600;
  const touch = matchMedia('(pointer: coarse)').matches;
  const mobile = touch || smallScreen;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4; // o Safari não indica: assume 4 GB
  const saveData = !!navigator.connection?.saveData;
  const weak = cores <= 2 || mem < 2 || saveData;
  // perfil leve: telemóvel/tablet, ou computador com poucos núcleos ou pouca memória
  const lowPower = mobile || cores < 4 || mem < 4;
  const webgl = typeof window.WebGLRenderingContext !== 'undefined';
  let use3D = webgl && !weak && !reduced;
  if (q === 'off') use3D = false;
  if (q === 'on' && webgl) use3D = true;
  return { reduced, mobile, lowPower, weak, webgl, use3D };
}
