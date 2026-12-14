import { rota, erro } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { criarLancamento } from '@/server/lancamentos';

/**
 * POST /api/casamento/pagamento { linha, item, valor, data, fonte, conta, efetivado, parcelas }
 * Cria o lançamento (categoria Casamento, "Casamento: <item>") que a aba Casamento soma sozinha.
 */
export default rota({
  POST: async (req) => {
    const b = req.body || {};
    const s = await carregarPlanilha({ fresco: true });
    const atual = s.casamento.itens.find((i) => i.linha === Number(b.linha));
    if (!atual || atual.item !== b.item) throw erro('Esse item mudou na planilha. Atualize a tela.', 409);
    return criarLancamento({
      fonte: b.fonte || 'conta',
      tipo: 'DESPESA',
      categoria: 'Casamento',
      valor: b.valor,
      data: b.data,
      competencia: b.competencia,
      detalhes: `Casamento: ${atual.item}`,
      conta: b.conta,
      efetivado: b.fonte === 'credito' ? false : Boolean(b.efetivado),
      fixa: false,
      parcelas: b.parcelas,
    });
  },
});
