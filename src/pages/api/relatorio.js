import { rota, erro } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { relatorio } from '@/lib/finance';
import { diasEntre } from '@/lib/format';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/relatorio?de=YYYY-MM-DD&ate=YYYY-MM-DD&fontes=conta,credito,vr */
export default rota({
  GET: async (req) => {
    const { de, ate } = req.query;
    if (!ISO.test(de || '') || !ISO.test(ate || '') || de > ate) throw erro('Período inválido');
    if (diasEntre(de, ate) > 3 * 366) throw erro('Período muito longo (máximo 3 anos)');
    const fontes = String(req.query.fontes || 'conta,credito,vr').split(',').filter((f) => ['conta', 'credito', 'vr'].includes(f));
    const s = await carregarPlanilha();
    return relatorio(s, { de, ate, fontes: fontes.length ? fontes : ['conta', 'credito', 'vr'] });
  },
});
