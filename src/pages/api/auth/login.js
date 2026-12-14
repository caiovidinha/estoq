import { criarToken, cookieSessao, senhaConfigurada, senhaCorreta } from '@/server/sessao';

// Limite simples de tentativas por IP (em memória, por instância)
const tentativas = new Map();
const JANELA_MS = 15 * 60 * 1000;
const MAX_TENTATIVAS = 8;

function ipDe(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'Método não permitido' });
  if (!senhaConfigurada()) {
    return res.status(503).json({ ok: false, erro: 'Defina APP_PASSWORD nas variáveis de ambiente.' });
  }

  const ip = ipDe(req);
  const agora = Date.now();
  const reg = tentativas.get(ip);
  const recente = reg && agora - reg.inicio < JANELA_MS ? reg : { inicio: agora, falhas: 0 };
  if (recente.falhas >= MAX_TENTATIVAS) {
    return res.status(429).json({ ok: false, erro: 'Muitas tentativas. Espere alguns minutos.' });
  }

  if (!(await senhaCorreta(req.body?.senha))) {
    recente.falhas += 1;
    tentativas.set(ip, recente);
    await new Promise((r) => setTimeout(r, 400));
    return res.status(401).json({ ok: false, erro: 'Senha incorreta.' });
  }

  tentativas.delete(ip);
  res.setHeader('Set-Cookie', cookieSessao(await criarToken(), { producao: process.env.NODE_ENV === 'production' }));
  return res.status(200).json({ ok: true });
}
