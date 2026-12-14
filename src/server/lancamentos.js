// Escrita de lançamentos na planilha (criar, editar, mudar situação, excluir).
import { aba, anexar, escrever, excluirLinha } from './google.js';
import {
  ABAS, parseId, versaoDaLinha, lerLinhaCrua, invalidarPlanilha, normalizarLinha,
} from './planilha.js';
import {
  isoParaBR, rotuloMesPlanilha, somarMeses, hojeISO,
} from '../lib/format.js';

export class ErroValidacao extends Error {
  constructor(msg, status = 400) {
    super(msg);
    this.status = status;
  }
}

const FONTES = ['conta', 'credito', 'vr'];
const SITUACOES = {
  RECEITA: ['Recebido', 'A receber'],
  DESPESA: ['Pago', 'A pagar'],
};
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const COMP = /^\d{4}-\d{2}$/;

/** Valida e normaliza a entrada vinda do formulário. */
export function validarEntrada(e) {
  const fonte = e.fonte;
  if (!FONTES.includes(fonte)) throw new ErroValidacao('Fonte inválida');
  const tipo = String(e.tipo || '').toUpperCase();
  if (!SITUACOES[tipo]) throw new ErroValidacao('Tipo deve ser RECEITA ou DESPESA');
  const valorAbs = Math.abs(Number(e.valor));
  if (!Number.isFinite(valorAbs) || valorAbs === 0) throw new ErroValidacao('Informe um valor');
  if (!ISO.test(e.data || '')) throw new ErroValidacao('Data inválida');
  const competencia = e.competencia || e.data.slice(0, 7);
  if (!COMP.test(competencia)) throw new ErroValidacao('Mês de referência inválido');
  const categoria = String(e.categoria || '').trim();
  if (!categoria) throw new ErroValidacao('Escolha uma categoria');
  let situacao = e.situacao;
  if (!SITUACOES[tipo].includes(situacao)) {
    situacao = e.efetivado === false ? SITUACOES[tipo][1] : SITUACOES[tipo][0];
  }
  const conta = String(e.conta || '').trim();
  if (fonte !== 'vr' && !conta) throw new ErroValidacao(fonte === 'credito' ? 'Escolha o cartão' : 'Escolha a conta');
  const parcelas = Math.max(1, Math.min(48, parseInt(e.parcelas, 10) || 1));
  if (parcelas > 1 && fonte !== 'credito') throw new ErroValidacao('Parcelamento só existe no crédito');

  return {
    fonte,
    tipo,
    categoria,
    valor: Math.round(valorAbs * 100) / 100 * (tipo === 'DESPESA' ? -1 : 1),
    data: e.data,
    competencia,
    detalhes: String(e.detalhes || '').trim(),
    situacao,
    conta,
    fixa: Boolean(e.fixa),
    parcelas,
  };
}

function montarLinha(l) {
  const mes = rotuloMesPlanilha(Number(l.competencia.slice(5, 7)));
  const base = [l.tipo, l.categoria, l.valor, isoParaBR(l.data), mes, l.detalhes, l.situacao];
  if (l.fonte === 'vr') return base;
  if (l.fonte === 'credito') return [...base, l.conta, l.fixa, Number(l.competencia.slice(0, 4))];
  return [...base, l.conta, l.fixa];
}

/** Divide um valor em parcelas com centavos corretos (a última absorve a diferença). */
export function dividirParcelas(total, n) {
  const centavos = Math.round(Math.abs(total) * 100);
  const base = Math.floor(centavos / n);
  const sinal = total < 0 ? -1 : 1;
  return Array.from({ length: n }, (_, i) => (sinal * (i === n - 1 ? centavos - base * (n - 1) : base)) / 100);
}

export function linhasParaCriar(entrada) {
  const l = validarEntrada(entrada);
  if (l.parcelas === 1) return { aba: ABAS[l.fonte], linhas: [montarLinha(l)] };
  const valores = dividirParcelas(l.valor, l.parcelas);
  const linhas = valores.map((valor, i) => montarLinha({
    ...l,
    valor,
    competencia: somarMeses(l.competencia, i),
    detalhes: `${l.detalhes || l.categoria} (${i + 1}/${l.parcelas})`,
    situacao: 'A pagar',
  }));
  return { aba: ABAS[l.fonte], linhas };
}

export async function criarLancamento(entrada) {
  const { aba: nomeAba, linhas } = linhasParaCriar(entrada);
  const ultima = nomeAba === ABAS.credito ? 'J' : nomeAba === ABAS.vr ? 'G' : 'I';
  await anexar(`${aba(nomeAba)}!A:${ultima}`, linhas);
  invalidarPlanilha();
  return { criados: linhas.length };
}

/** Garante que a linha não mudou desde que o app a leu (linhas podem ter sido movidas). */
async function conferirVersao(id, versao) {
  const ref = parseId(id);
  if (!ref) throw new ErroValidacao('Lançamento inválido');
  const crua = await lerLinhaCrua(ref.aba, ref.linha);
  if (!versao || versaoDaLinha(crua) !== versao) {
    invalidarPlanilha();
    throw new ErroValidacao('Esse lançamento mudou na planilha. Atualize a tela e tente de novo.', 409);
  }
  return { ref, atual: normalizarLinha(ref.fonte, crua, ref.linha) };
}

export async function editarLancamento(id, versao, entrada) {
  const { ref, atual } = await conferirVersao(id, versao);
  const l = validarEntrada({ ...entrada, fonte: ref.fonte, parcelas: 1 });
  const linha = montarLinha(l);
  if (atual?.fatura) {
    // O valor de "Fatura X" é uma fórmula na planilha: não sobrescrever a coluna C
    await escrever(`${aba(ref.aba)}!A${ref.linha}:B${ref.linha}`, [linha.slice(0, 2)]);
    await escrever(`${aba(ref.aba)}!D${ref.linha}:I${ref.linha}`, [linha.slice(3)]);
  } else {
    const ultima = ref.fonte === 'credito' ? 'J' : ref.fonte === 'vr' ? 'G' : 'I';
    await escrever(`${aba(ref.aba)}!A${ref.linha}:${ultima}${ref.linha}`, [linha]);
  }
  invalidarPlanilha();
}

/**
 * Marca como pago/recebido (ou volta para pendente).
 * Se a data é futura e o lançamento está sendo efetivado agora, a data passa a ser hoje.
 */
export async function alterarSituacao(id, versao, efetivar) {
  const { ref, atual } = await conferirVersao(id, versao);
  if (!atual) throw new ErroValidacao('Linha vazia na planilha', 409);
  const [feito, pendente] = SITUACOES[atual.tipo];
  const situacao = efetivar ? feito : pendente;
  await escrever(`${aba(ref.aba)}!G${ref.linha}`, [[situacao]]);
  const hoje = hojeISO();
  if (efetivar && atual.data && atual.data > hoje) {
    await escrever(`${aba(ref.aba)}!D${ref.linha}`, [[isoParaBR(hoje)]]);
  }
  invalidarPlanilha();
  return { situacao };
}

export async function excluirLancamento(id, versao) {
  const { ref } = await conferirVersao(id, versao);
  await excluirLinha(ref.aba, ref.linha);
  invalidarPlanilha();
}
