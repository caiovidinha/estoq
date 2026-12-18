import { rota, hojeDaRequisicao } from '@/server/api';
import { carregarPlanilha } from '@/server/planilha';
import { criarLancamento } from '@/server/lancamentos';
import { filtrarLancamentos, ordenarPorData } from '@/lib/finance';

export default rota({
  /**
   * GET /api/lancamentos?fonte=conta|credito|vr&situacao=efetivado|pendente&tipo=RECEITA|DESPESA
   *   &competencia=YYYY-MM&de=&ate=&categoria=&conta=&busca=&ordem=asc|desc&limite=50&pular=0
   */
  GET: async (req) => {
    const s = await carregarPlanilha({ fresco: req.query.fresco === '1' });
    const q = req.query;
    let lista = filtrarLancamentos(s.lancamentos, q);
    if (q.atrasados === '1') {
      const hoje = hojeDaRequisicao(req);
      lista = lista.filter((l) => !l.efetivado && l.fonte !== 'credito' && l.data && l.data < hoje);
    }
    lista = ordenarPorData(lista, q.ordem === 'asc' ? 'asc' : 'desc');
    const limite = Math.min(500, parseInt(q.limite, 10) || 60);
    const pular = Math.max(0, parseInt(q.pular, 10) || 0);
    const entradas = lista.filter((l) => l.valor > 0 && !l.transferencia).reduce((a, l) => a + l.valor, 0);
    const saidas = lista.filter((l) => l.valor < 0 && !l.transferencia).reduce((a, l) => a + l.valor, 0);
    return {
      total: lista.length,
      entradas: Math.round(entradas * 100) / 100,
      saidas: Math.round(saidas * 100) / 100,
      itens: lista.slice(pular, pular + limite),
    };
  },
  POST: async (req) => criarLancamento(req.body || {}),
});
