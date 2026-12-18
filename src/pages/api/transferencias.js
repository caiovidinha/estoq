import { rota } from '@/server/api';
import { criarTransferencia, alterarSituacaoTransferencia, excluirTransferencia } from '@/server/transferencias';

/**
 * POST   /api/transferencias { de, para, valor, data, detalhes, efetivado } → saída + entrada
 * PATCH  /api/transferencias { id, versao, efetivado } → muda as duas pontas
 * DELETE /api/transferencias { id, versao } → apaga as duas pontas
 */
export default rota({
  POST: (req) => criarTransferencia(req.body || {}),
  PATCH: (req) => alterarSituacaoTransferencia(req.body?.id, req.body?.versao, Boolean(req.body?.efetivado)),
  DELETE: (req) => excluirTransferencia(req.body?.id, req.body?.versao),
});
