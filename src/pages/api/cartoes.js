import { rota, hojeDaRequisicao } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { resumoCartoes, ordenarPorData } from '@/lib/finance';

/**
 * GET /api/cartoes                                → cartões com limites e faturas
 * GET /api/cartoes?cartao=Nome&competencia=YYYY-MM → compras de uma fatura
 */
export default rota({
  GET: async (req) => {
    const s = await carregarPlanilha();
    const { cartao, competencia } = req.query;
    if (cartao && competencia) {
      const itens = ordenarPorData(s.lancamentos.filter((l) => l.fonte === 'credito' && l.conta === cartao && l.competencia === competencia));
      const total = -itens.reduce((a, l) => a + l.valor, 0);
      const aberto = -itens.filter((l) => !l.efetivado).reduce((a, l) => a + l.valor, 0);
      // Pagamento correspondente lançado na conta ("Fatura <cartão>")
      const pagamento = s.lancamentos.find((l) => l.fatura && l.competencia === competencia
        && l.detalhes.toLowerCase() === `fatura ${cartao}`.toLowerCase()) || null;
      return { cartao, competencia, total: Math.round(total * 100) / 100, aberto: Math.round(aberto * 100) / 100, itens, pagamento };
    }
    return { cartoes: resumoCartoes(s, hojeDaRequisicao(req)) };
  },
});
