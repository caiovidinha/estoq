import { rota, hojeDaRequisicao } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { resumoGeral } from '@/lib/finance';

export default rota({
  GET: async (req) => {
    const s = await carregarPlanilha();
    return resumoGeral(s, hojeDaRequisicao(req));
  },
});
