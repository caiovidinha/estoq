import { rota, hojeDaRequisicao } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { totaisDoAno } from '@/lib/finance';

export default rota({
  GET: async (req) => {
    const s = await carregarPlanilha();
    const hoje = hojeDaRequisicao(req);
    const ano = parseInt(req.query.ano, 10) || Number(hoje.slice(0, 4));
    return totaisDoAno(s, { ano, hoje });
  },
});
