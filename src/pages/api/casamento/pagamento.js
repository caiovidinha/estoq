import { rota, erro, hojeDaRequisicao } from '@/server/api';
import { carregarPlanilha, invalidarPlanilha, ABAS } from '@/server/planilha';
import { aba, anexar } from '@/server/google';
import { linhasParaCriar, criarLancamento } from '@/server/lancamentos';
import { montarPlano } from '@/lib/casamento';

/**
 * POST /api/casamento/pagamento { linha, item, entrada?, restante }
 * Cria os lançamentos do plano (categoria Casamento, "Casamento: <item>…"), que a aba Casamento soma sozinha:
 *  - entrada e Pix: um lançamento por pagamento na conta (pago ou agendado);
 *  - cartão: uma compra parcelada, uma parcela por fatura.
 */
export default rota({
  POST: async (req) => {
    const b = req.body || {};
    const s = await carregarPlanilha({ fresco: true });
    const atual = s.casamento.itens.find((i) => i.linha === Number(b.linha));
    if (!atual || atual.item !== b.item) throw erro('Esse item mudou na planilha. Atualize a tela.', 409);

    const { pagamentos, erro: problema } = montarPlano({ entrada: b.entrada, restante: b.restante }, hojeDaRequisicao(req));
    if (problema) throw erro(problema);
    const detalhes = `Casamento: ${atual.item}`;
    const base = { tipo: 'DESPESA', categoria: 'Casamento', fixa: false };

    const naConta = pagamentos.filter((p) => p.fonte === 'conta');
    const linhas = naConta.flatMap((p) => linhasParaCriar({
      ...base, fonte: 'conta', valor: p.valor, data: p.data, conta: p.conta,
      detalhes: detalhes + (p.sufixo || ''), efetivado: p.efetivado,
    }).linhas);
    if (linhas.length) await anexar(`${aba(ABAS.conta)}!A:I`, linhas);

    const noCartao = pagamentos.filter((p) => p.fonte === 'credito');
    if (noCartao.length) {
      await criarLancamento({
        ...base, fonte: 'credito', valor: noCartao.reduce((t, p) => t + p.valor, 0), data: noCartao[0].data,
        competencia: noCartao[0].fatura, conta: noCartao[0].conta, detalhes, efetivado: false, parcelas: noCartao.length,
      });
    }
    invalidarPlanilha();
    return { criados: linhas.length + noCartao.length };
  },
});
