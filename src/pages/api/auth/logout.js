import { cookieSaida } from '@/server/sessao';

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'Método não permitido' });
  res.setHeader('Set-Cookie', cookieSaida({ producao: process.env.NODE_ENV === 'production' }));
  return res.status(200).json({ ok: true });
}
