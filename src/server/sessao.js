// Sessão assinada (HMAC-SHA256) — funciona no middleware (Edge) e nas rotas (Node).

export const COOKIE_SESSAO = 'cashflow_sessao';
export const DURACAO_SESSAO_S = 60 * 60 * 24 * 60; // 60 dias

const enc = new TextEncoder();

export function senhaConfigurada() {
  return Boolean(process.env.APP_PASSWORD);
}

function segredo() {
  // Trocar a senha invalida todas as sessões abertas
  return process.env.AUTH_SECRET || `cashflow:${process.env.APP_PASSWORD || ''}`;
}

function b64url(buf) {
  let s = '';
  new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function assinar(texto) {
  const chave = await crypto.subtle.importKey('raw', enc.encode(segredo()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', chave, enc.encode(texto)));
}

function iguais(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function criarToken(agora = Date.now()) {
  const exp = Math.floor(agora / 1000) + DURACAO_SESSAO_S;
  const corpo = `v1.${exp}`;
  return `${corpo}.${await assinar(corpo)}`;
}

export async function tokenValido(token, agora = Date.now()) {
  if (!token || !senhaConfigurada()) return false;
  const partes = token.split('.');
  if (partes.length !== 3 || partes[0] !== 'v1') return false;
  const exp = Number(partes[1]);
  if (!Number.isFinite(exp) || exp * 1000 < agora) return false;
  return iguais(await assinar(`v1.${exp}`), partes[2]);
}

/** Compara a senha sem vazar tempo (compara os hashes). */
export async function senhaCorreta(tentativa) {
  const certa = process.env.APP_PASSWORD;
  if (!certa || typeof tentativa !== 'string') return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(tentativa)),
    crypto.subtle.digest('SHA-256', enc.encode(certa)),
  ]);
  return iguais(b64url(a), b64url(b));
}

export function cookieSessao(token, { producao }) {
  return [
    `${COOKIE_SESSAO}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${DURACAO_SESSAO_S}`,
    producao ? 'Secure' : '',
  ].filter(Boolean).join('; ');
}

export function cookieSaida({ producao }) {
  return [`${COOKIE_SESSAO}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0', producao ? 'Secure' : '']
    .filter(Boolean).join('; ');
}
