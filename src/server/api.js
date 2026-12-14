// Ajudante para rotas da API: um handler por método e erros padronizados.
import { hojeISO } from '../lib/format.js';
import { dryRun } from './google.js';

/**
 * rota({ GET: async (req, res) => dados, POST: ... })
 * O retorno do handler vira `{ ok: true, ...dados }`.
 * Erros com `.status` viram `{ ok: false, erro }` com esse status.
 */
export function rota(handlers) {
  return async function handler(req, res) {
    const fn = handlers[req.method];
    if (!fn) {
      res.setHeader('Allow', Object.keys(handlers).join(', '));
      return res.status(405).json({ ok: false, erro: 'Método não permitido' });
    }
    try {
      const dados = await fn(req, res);
      if (res.headersSent) return undefined;
      res.setHeader('Cache-Control', 'private, no-store');
      // modoTeste avisa a interface que nada está sendo gravado
      return res.status(200).json({ ok: true, ...(dryRun() ? { modoTeste: true } : {}), ...(dados || {}) });
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error(`[api] ${req.method} ${req.url}`, err);
      return res.status(status).json({
        ok: false,
        erro: status >= 500 ? 'Não foi possível falar com a planilha. Tente de novo.' : err.message,
      });
    }
  };
}

/** Data de "hoje" — aceita ?hoje=YYYY-MM-DD só fora de produção (para testes). */
export function hojeDaRequisicao(req) {
  const q = req.query?.hoje;
  if (q && process.env.NODE_ENV !== 'production' && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q;
  return hojeISO();
}

export function erro(msg, status = 400) {
  const e = new Error(msg);
  e.status = status;
  return e;
}
