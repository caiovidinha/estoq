import { rota, hojeDaRequisicao, erro } from '@/server/api';
import { carregarPlanilha, invalidarPlanilha } from '@/server/planilha';
import { escrever } from '@/server/google';
import { resumoCasamento } from '@/lib/finance';
import { isoParaBR } from '@/lib/format';

const STATUS = ['A definir', 'Orçamento', 'Fechado'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

const formulas = (n) => [
  `=D${n}-SUMIFS(Extrato!C:C;Extrato!B:B;"Casamento";Extrato!F:F;"Casamento: "&A${n}&"*";Extrato!G:G;"Pago")-SUMIFS('Extrato Crédito'!C:C;'Extrato Crédito'!B:B;"Casamento";'Extrato Crédito'!F:F;"Casamento: "&A${n}&"*")`,
  `=-SUMIFS(Extrato!C:C;Extrato!B:B;"Casamento";Extrato!F:F;"Casamento: "&A${n}&"*";Extrato!G:G;"A pagar")`,
  `=MAX(0;C${n}-E${n}-F${n})`,
];

function validarCampos(b) {
  const out = {};
  if (b.fornecedor !== undefined) out.fornecedor = String(b.fornecedor).trim().slice(0, 80);
  if (b.valor !== undefined) {
    const v = Number(b.valor);
    if (!Number.isFinite(v) || v < 0) throw erro('Valor inválido');
    out.valor = Math.round(v * 100) / 100;
  }
  if (b.pagoAntes !== undefined) {
    const v = Number(b.pagoAntes);
    if (!Number.isFinite(v) || v < 0) throw erro('Valor já pago inválido');
    out.pagoAntes = Math.round(v * 100) / 100;
  }
  if (b.status !== undefined) {
    if (!STATUS.includes(b.status)) throw erro('Status inválido');
    out.status = b.status;
  }
  if (b.quemPaga !== undefined) out.quemPaga = String(b.quemPaga).trim().slice(0, 40) || 'Nós';
  if (b.prazo !== undefined) {
    if (b.prazo && !ISO.test(b.prazo)) throw erro('Prazo inválido');
    out.prazo = b.prazo || '';
  }
  if (b.observacoes !== undefined) out.observacoes = String(b.observacoes).trim().slice(0, 200);
  return out;
}

/**
 * GET   /api/casamento?reserva=2000      → orçamento, totais e se o dinheiro chega
 * POST  /api/casamento { item, ...campos } → novo item
 * PATCH /api/casamento { linha, item, ...campos } → altera um item (o nome não muda: liga os pagamentos)
 */
export default rota({
  GET: async (req) => {
    const s = await carregarPlanilha();
    const reserva = Math.max(0, Number(req.query.reserva) || 0);
    return resumoCasamento(s, { hoje: hojeDaRequisicao(req), reserva });
  },
  PATCH: async (req) => {
    const { linha, item } = req.body || {};
    const s = await carregarPlanilha({ fresco: true });
    const atual = s.casamento.itens.find((i) => i.linha === Number(linha));
    if (!atual || atual.item !== item) throw erro('Esse item mudou na planilha. Atualize a tela.', 409);
    const c = validarCampos(req.body);
    const n = atual.linha;
    const mapa = { fornecedor: 'B', valor: 'C', pagoAntes: 'D', status: 'H', quemPaga: 'I', prazo: 'J', observacoes: 'K' };
    for (const [campo, col] of Object.entries(mapa)) {
      if (c[campo] === undefined) continue;
      const v = campo === 'prazo' && c.prazo ? isoParaBR(c.prazo) : c[campo];
      await escrever(`Casamento!${col}${n}`, [[v]]);
    }
    invalidarPlanilha();
  },
  POST: async (req) => {
    const item = String(req.body?.item || '').trim();
    if (!item) throw erro('Dê um nome ao item');
    if (item.length > 60) throw erro('Nome muito longo');
    const s = await carregarPlanilha({ fresco: true });
    if (s.casamento.itens.some((i) => i.item.toLowerCase() === item.toLowerCase())) throw erro('Esse item já existe');
    const c = validarCampos({ status: 'Orçamento', quemPaga: 'Nós', valor: 0, ...req.body });
    const n = Math.max(1, ...s.casamento.itens.map((i) => i.linha)) + 1;
    await escrever(`Casamento!A${n}:K${n}`, [[
      item, c.fornecedor || '', c.valor, c.pagoAntes || 0, ...formulas(n), c.status, c.quemPaga, c.prazo ? isoParaBR(c.prazo) : '', c.observacoes || '',
    ]]);
    invalidarPlanilha();
    return { linha: n };
  },
});
