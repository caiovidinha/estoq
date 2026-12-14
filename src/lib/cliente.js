// Acesso à API pelo navegador (SWR + helpers de escrita).
import useSWR, { mutate } from 'swr';

export class ErroApi extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
}

async function tratar(res) {
  let corpo = null;
  try { corpo = await res.json(); } catch { /* sem corpo */ }
  if (res.status === 401 && typeof window !== 'undefined' && window.location.pathname !== '/login') {
    const volta = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?volta=${volta}`;
  }
  if (!res.ok || corpo?.ok === false || corpo?.success === false) {
    throw new ErroApi(corpo?.erro || corpo?.error || 'Algo deu errado', res.status);
  }
  return corpo;
}

export const buscar = (url) => fetch(url, { credentials: 'same-origin' }).then(tratar);

export function useApi(url, opcoes) {
  return useSWR(url, buscar, { revalidateOnFocus: true, dedupingInterval: 4000, keepPreviousData: true, ...opcoes });
}

/** Envia uma escrita e, ao terminar, recarrega todos os dados de finanças. */
export async function enviar(url, metodo, corpo) {
  const res = await fetch(url, {
    method: metodo,
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await tratar(res);
  await revalidarFinancas();
  return dados;
}

export function revalidarFinancas() {
  return mutate((chave) => typeof chave === 'string' && chave.startsWith('/api/') && !chave.startsWith('/api/investimentos'));
}

/** Monta query string ignorando vazios. */
export function qs(params) {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false);
  return p.length ? `?${new URLSearchParams(p).toString()}` : '';
}
