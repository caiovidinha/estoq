import { rota, hojeDaRequisicao, erro } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { totaisDoMes, horizonte } from '@/lib/finance';
import { MESES_HORIZONTE } from '@/lib/config';

/**
 * GET /api/fluxo?mes=YYYY-MM[&diario=160]  → dia a dia do mês + totais
 * GET /api/fluxo?horizonte=1[&meses=9]      → fim de cada mês nos próximos meses
 */
export default rota({
  GET: async (req) => {
    const s = await carregarPlanilha();
    const hoje = hojeDaRequisicao(req);
    const diarioPrevisto = req.query.diario != null ? Number(req.query.diario) : undefined;
    const base = { diarioAlvo: s.diario.alvo, saldoAtual: s.saldos.conta };
    if (req.query.horizonte) {
      const meses = Math.min(24, Math.max(1, parseInt(req.query.meses, 10) || MESES_HORIZONTE));
      return { ...base, meses: horizonte(s, { hoje, meses, diarioPrevisto }), projecaoPlanilha: s.projecaoMensal };
    }
    const m = /^(\d{4})-(\d{2})$/.exec(req.query.mes || hoje.slice(0, 7));
    if (!m) throw erro('Mês inválido');
    return { ...base, ...totaisDoMes(s, { ano: +m[1], mes: +m[2], hoje, diarioPrevisto }) };
  },
});
