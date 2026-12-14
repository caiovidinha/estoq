import { rota } from '@/server/api';
import { editarLancamento, alterarSituacao, excluirLancamento } from '@/server/lancamentos';

/**
 * PUT    /api/lancamentos/E:12  { versao, ...campos }  → edita
 * PATCH  /api/lancamentos/E:12  { versao, efetivado }  → marca pago/recebido ou pendente
 * DELETE /api/lancamentos/E:12  { versao }             → exclui a linha
 */
export default rota({
  PUT: async (req) => {
    const { versao, ...campos } = req.body || {};
    await editarLancamento(req.query.id, versao, campos);
  },
  PATCH: async (req) => alterarSituacao(req.query.id, req.body?.versao, Boolean(req.body?.efetivado)),
  DELETE: async (req) => {
    await excluirLancamento(req.query.id, req.body?.versao || req.query.versao);
  },
});
