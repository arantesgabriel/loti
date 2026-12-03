const DEPLOYMENT_HOST = /^loti-[a-z0-9]{9}-arantesgabriels-projects\.vercel\.app$/;

export function previewOrigin(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('URL de Preview inválida.'); }
  if (url.protocol !== 'https:' || !DEPLOYMENT_HOST.test(url.hostname) ||
      url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('URL não corresponde a um deployment imutável Loti permitido.');
  }
  return url.origin;
}
