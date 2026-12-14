import { rota, hojeDaRequisicao, erro } from '@/server/api';
import { carregarPlanilha, invalidarPlanilha, ABAS } from '@/server/planilha';
import { linhasParaCriar } from '@/server/lancamentos';
import { anexar, aba } from '@/server/google';
import { assinaturasDoMes } from '@/lib/finance';

const COMP = /^\d{4}-\d{2}$/;

/**
 * GET  /api/assinaturas?competencia=YYYY-MM → assinaturas e se já foram lançadas no mês
 * POST /api/assinaturas { competencia, nomes: [] } → lança no crédito as que faltam
 */
export default rota({
  GET: async (req) => {
    const competencia = COMP.test(req.query.competencia || '') ? req.query.competencia : hojeDaRequisicao(req).slice(0, 7);
    const s = await carregarPlanilha();
    const lista = assinaturasDoMes(s, competencia);
    const porCartao = {};
    lista.forEach((a) => { porCartao[a.cartao] = (porCartao[a.cartao] || 0) + a.valor; });
    return {
      competencia,
      lista,
      totalMensal: Math.round(lista.reduce((t, a) => t + a.valor, 0) * 100) / 100,
      porCartao,
    };
  },
  POST: async (req) => {
    const { competencia, nomes } = req.body || {};
    if (!COMP.test(competencia || '')) throw erro('Mês inválido');
    const s = await carregarPlanilha({ fresco: true });
    const escolhidas = assinaturasDoMes(s, competencia)
      .filter((a) => !a.lancadaId && (!Array.isArray(nomes) || nomes.includes(a.nome)));
    if (!escolhidas.length) return { criados: 0 };
    const linhas = escolhidas.flatMap((a) => linhasParaCriar(a.lancamento).linhas);
    await anexar(`${aba(ABAS.credito)}!A:J`, linhas);
    invalidarPlanilha();
    return { criados: linhas.length };
  },
});
