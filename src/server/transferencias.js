// Transferências entre contas e caixinhas: sempre duas linhas no Extrato (saída e entrada).
import { aba, anexar } from './google.js';
import { ABAS, carregarPlanilha, invalidarPlanilha } from './planilha.js';
import {
  ErroValidacao, linhasParaCriar, alterarSituacao, excluirLancamento,
} from './lancamentos.js';

export const CATEGORIA = 'Transferência';

/** As duas linhas de uma transferência nova (função pura). */
export function linhasDaTransferencia({ de, para, valor, data, detalhes, efetivado }, contas) {
  if (!de || !para) throw new ErroValidacao('Escolha as duas contas');
  if (de === para) throw new ErroValidacao('Escolha contas diferentes');
  if (contas && (!contas.includes(de) || !contas.includes(para))) throw new ErroValidacao('Conta desconhecida');
  const comum = {
    fonte: 'conta', categoria: CATEGORIA, valor, data, efetivado,
    detalhes: String(detalhes || '').trim() || `${de} → ${para}`, fixa: false,
  };
  return [
    ...linhasParaCriar({ ...comum, tipo: 'DESPESA', conta: de }).linhas,
    ...linhasParaCriar({ ...comum, tipo: 'RECEITA', conta: para }).linhas,
  ];
}

export async function criarTransferencia(entrada) {
  const s = await carregarPlanilha();
  const linhas = linhasDaTransferencia(entrada, s.config.contas);
  await anexar(`${aba(ABAS.conta)}!A:I`, linhas);
  invalidarPlanilha();
  return { criados: 1 };
}

/** As duas pontas, conferindo que a que o app mostrou ainda é a mesma. */
async function pontas(id, versao) {
  const s = await carregarPlanilha({ fresco: true });
  const l = s.lancamentos.find((x) => x.id === id);
  if (!l || l.versao !== versao) throw new ErroValidacao('Essa transferência mudou na planilha. Atualize a tela.', 409);
  const par = l.transferencia && s.lancamentos.find((x) => x.id === l.transferencia.par);
  return par ? [l, par] : [l];
}

export async function alterarSituacaoTransferencia(id, versao, efetivar) {
  for (const l of await pontas(id, versao)) await alterarSituacao(l.id, l.versao, efetivar);
}

export async function excluirTransferencia(id, versao) {
  // Apaga a linha de baixo primeiro: assim a de cima não muda de número
  const lista = (await pontas(id, versao)).sort((a, b) => Number(b.id.split(':')[1]) - Number(a.id.split(':')[1]));
  for (const l of lista) await excluirLancamento(l.id, l.versao);
}
