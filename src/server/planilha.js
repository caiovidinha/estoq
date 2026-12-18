// Leitura da planilha "Controle Financeiro" num único retrato (snapshot) normalizado.
// Todas as rotas da API calculam a partir daqui, com uma só chamada ao Google por vez.
import { lerIntervalos } from './google.js';
import { parearTransferencias } from '../lib/finance.js';
import {
  serialParaISO, brParaISO, competenciaDe, numeroDoMesPlanilha, parseValor,
} from '../lib/format.js';

export const ABAS = {
  conta: 'Extrato',
  credito: 'Extrato Crédito',
  vr: 'Extrato VR',
};
export const PREFIXO_ID = { conta: 'E', credito: 'C', vr: 'V' };
const FONTE_POR_PREFIXO = { E: 'conta', C: 'credito', V: 'vr' };

const RANGES = [
  'Extrato!A:I',
  "'Extrato Crédito'!A:J",
  "'Extrato VR'!A:G",
  'API!A1:P40',
  "'Configurações'!A:G",
  "'Cartões'!A:B",
  'Mensal!A:H',
  "'Diário'!F:N",
  'Assinaturas!A:G',
  'Pagamentos!A:L',
  'Casamento!A1:N200',
];

// ─── utilitários ─────────────────────────────────────────────────────────────

const txt = (v) => (v == null ? '' : String(v).trim());
const num = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : parseValor(v));
const bool = (v) => v === true || String(v).toUpperCase() === 'TRUE';
const data = (v) => (typeof v === 'number' ? serialParaISO(v) : brParaISO(v));

/** Hash curto e estável do conteúdo cru da linha (detecta edição concorrente). */
export function versaoDaLinha(linha) {
  const s = JSON.stringify(linha || []);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function parseId(id) {
  const m = /^([ECV]):(\d+)$/.exec(String(id || ''));
  if (!m) return null;
  const fonte = FONTE_POR_PREFIXO[m[1]];
  return { fonte, aba: ABAS[fonte], linha: Number(m[2]) };
}

const EFETIVADO = new Set(['pago', 'paga', 'recebido', 'recebida']);
export const ehEfetivado = (situacao) => EFETIVADO.has(String(situacao || '').toLowerCase());

/** Normaliza uma linha de qualquer extrato. */
export function normalizarLinha(fonte, linha, numeroLinha) {
  const tipo = txt(linha[0]).toUpperCase();
  const dataISO = data(linha[3]);
  if (!tipo && !dataISO) return null;
  if (tipo !== 'RECEITA' && tipo !== 'DESPESA') return null;

  const categoria = txt(linha[1]);
  const detalhes = txt(linha[5]);
  const situacao = txt(linha[6]);
  const anoExplicito = fonte === 'credito' && Number(linha[9]) > 2000 ? Number(linha[9]) : null;
  const conta = fonte === 'vr' ? 'Vale Benefícios' : txt(linha[7]);

  return {
    id: `${PREFIXO_ID[fonte]}:${numeroLinha}`,
    versao: versaoDaLinha(linha),
    fonte,
    tipo,
    categoria,
    valor: num(linha[2]),
    data: dataISO,
    competencia: competenciaDe(linha[4], dataISO, anoExplicito),
    detalhes,
    situacao,
    efetivado: ehEfetivado(situacao),
    conta,
    fixa: fonte === 'vr' ? false : bool(linha[8]),
    // Lançamentos "Fatura X" no extrato da conta são calculados por fórmula na planilha
    fatura: fonte === 'conta' && categoria.toLowerCase() === 'cartão' && /^fatura\b/i.test(detalhes),
  };
}

function normalizarExtrato(fonte, linhas) {
  const out = [];
  for (let i = 1; i < linhas.length; i++) {
    const l = normalizarLinha(fonte, linhas[i], i + 1);
    if (l) out.push(l);
  }
  return out;
}

function colunaUnica(linhas, col) {
  const vistos = new Set();
  const out = [];
  for (let i = 1; i < linhas.length; i++) {
    const v = txt(linhas[i]?.[col]);
    if (v && !vistos.has(v)) {
      vistos.add(v);
      out.push(v);
    }
  }
  return out;
}

/** Monta o snapshot a partir dos valores crus (função pura, testável). */
export function montarSnapshot(valores) {
  const [extrato, credito, vr, api, config, cartoes, mensal, diario, assinaturas, pagamentos, casamento = []] = valores;

  const lancamentos = [
    ...normalizarExtrato('conta', extrato),
    ...normalizarExtrato('credito', credito),
    ...normalizarExtrato('vr', vr),
  ];
  parearTransferencias(lancamentos);

  // Configurações
  const categorias = [];
  for (let i = 1; i < config.length; i++) {
    const nome = txt(config[i]?.[0]);
    if (nome) categorias.push({ nome, icone: txt(config[i]?.[5]) || null });
  }
  const limites = {};
  for (let i = 1; i < cartoes.length; i++) {
    const nome = txt(cartoes[i]?.[0]);
    if (nome) limites[nome] = num(cartoes[i]?.[1]);
  }
  const nomesCartoes = colunaUnica(config, 4);
  // A aba Cartões usa FLATTEN(Configurações!E2:E): os limites seguem a mesma ordem
  nomesCartoes.forEach((nome, i) => {
    if (!(nome in limites)) limites[nome] = num(cartoes[i + 1]?.[1]);
  });

  // Saldos calculados pela própria planilha (aba API)
  const saldoConta = num(api[1]?.[0]);
  const saldoVR = num(api[1]?.[1]);
  const saldosPorConta = [];
  for (let i = 1; i < api.length; i++) {
    const nome = txt(api[i]?.[14]);
    if (nome) saldosPorConta.push({ nome, saldo: num(api[i]?.[15]) });
  }

  // Mensal: projeção de saldo por mês. O ano é inferido pela sequência
  // (a coluna B tem erros de digitação, ex.: janeiro/2027 marcado como 2026).
  const projecaoMensal = [];
  let anterior = null;
  for (let i = 1; i < mensal.length; i++) {
    const l = mensal[i] || [];
    const mes = numeroDoMesPlanilha(l[0]);
    if (!mes) continue;
    let ano = Number(l[1]) || (anterior ? anterior.ano : null);
    if (anterior) {
      const esperado = anterior.mes === 12 ? anterior.ano + 1 : anterior.ano;
      if (ano !== esperado) ano = esperado;
    }
    anterior = { mes, ano };
    projecaoMensal.push({
      competencia: `${ano}-${String(mes).padStart(2, '0')}`,
      anoNaPlanilha: Number(l[1]) || null,
      saldoProjetado: num(l[2]),
      saldoLivre: num(l[3]),
      economia: num(l[7]),
    });
  }

  // Diário: previsão de gastos variáveis por categoria (F:H) e alvo diário (N1)
  const previsaoDiario = [];
  for (let i = 1; i < diario.length; i++) {
    const l = diario[i] || [];
    const categoria = txt(l[0]);
    if (categoria) {
      previsaoDiario.push({ categoria, previsto: num(l[1]), medio: num(l[2]), linha: i + 1 });
    }
  }
  const diarioAlvo = num(diario[0]?.[8]);
  const categoriasDiario = [];
  for (let i = 1; i < diario.length; i++) {
    const nome = txt(diario[i]?.[4]);
    if (nome) categoriasDiario.push({ nome, marcada: bool(diario[i]?.[5]), linha: i + 1 });
  }

  // Assinaturas
  const listaAssinaturas = [];
  for (let i = 1; i < assinaturas.length; i++) {
    const l = assinaturas[i] || [];
    const nome = txt(l[1]);
    if (!nome) continue;
    listaAssinaturas.push({
      linha: i + 1,
      grupo: txt(l[0]),
      nome,
      valor: Math.abs(num(l[2])),
      dia: Number(l[3]) || 1,
      diaFechamento: Number(l[4]) || null,
      cartao: txt(l[5]),
      faturaAnterior: txt(l[6]).toLowerCase().includes('anterior'),
    });
  }

  // Pagamentos: dívidas e parcelamentos
  const dividas = [];
  for (let i = 1; i < pagamentos.length; i++) {
    const l = pagamentos[i] || [];
    const descricao = txt(l[2]);
    if (!descricao && !txt(l[7])) continue;
    dividas.push({
      linha: i + 1,
      status: txt(l[0]),
      tipo: txt(l[1]),
      descricao,
      detalhes: txt(l[7]),
      valorTotal: num(l[3]),
      parcela: num(l[4]),
      restante: num(l[5]),
      quitacao: num(l[6]),
      pagas: Number(l[8]) || 0,
      parcelas: Number(l[9]) || 0,
      ultimoPagamento: typeof l[10] === 'number' ? serialParaISO(l[10]) : null,
      vencimento: typeof l[11] === 'number' ? serialParaISO(l[11]) : null,
    });
  }

  // Casamento: orçamento por item (A:K) e data do casamento (N1)
  const itensCasamento = [];
  // Só lê a aba no formato novo (Item | Fornecedor | Valor | Pago antes | Pago | Agendado | Falta | Status ...)
  const cabCasamento = (casamento[0] || []).map((c) => txt(c).toLowerCase());
  const formatoCasamento = cabCasamento[0] === 'item' && cabCasamento[4] === 'pago' && cabCasamento[6] === 'falta';
  for (let i = 1; formatoCasamento && i < casamento.length; i++) {
    const l = casamento[i] || [];
    const item = txt(l[0]);
    if (!item) continue;
    itensCasamento.push({
      linha: i + 1,
      item,
      fornecedor: txt(l[1]),
      valor: num(l[2]),
      pagoAntes: num(l[3]),
      pago: num(l[4]),
      agendado: num(l[5]),
      falta: num(l[6]),
      status: txt(l[7]) || 'A definir',
      quemPaga: txt(l[8]) || 'Nós',
      prazo: data(l[9]),
      observacoes: txt(l[10]),
    });
  }

  return {
    lancamentos,
    casamento: {
      data: formatoCasamento ? data(casamento[0]?.[13]) : null,
      itens: itensCasamento,
      formatoInvalido: casamento.length > 0 && !formatoCasamento,
    },
    config: {
      categorias,
      contas: colunaUnica(config, 3),
      cartoes: nomesCartoes.map((nome) => ({ nome, limite: limites[nome] || 0 })),
    },
    saldos: { conta: saldoConta, vr: saldoVR, porConta: saldosPorConta },
    projecaoMensal,
    diario: { alvo: diarioAlvo, previsao: previsaoDiario, categorias: categoriasDiario },
    assinaturas: listaAssinaturas,
    dividas,
  };
}

// ─── cache em memória ────────────────────────────────────────────────────────

const TTL_MS = 15_000;
let cache = null; // { em, promessa }

export async function carregarPlanilha({ fresco = false } = {}) {
  const agora = Date.now();
  if (!fresco && cache && agora - cache.em < TTL_MS) return cache.promessa;
  const promessa = lerIntervalos(RANGES)
    .catch((err) => {
      // Planilha sem a aba Casamento: lê o resto normalmente
      if (!/Casamento/.test(String(err?.message))) throw err;
      return lerIntervalos(RANGES.filter((r) => !r.startsWith('Casamento'))).then((v) => [...v, []]);
    })
    .then(montarSnapshot);
  cache = { em: agora, promessa };
  promessa.catch(() => { if (cache?.promessa === promessa) cache = null; });
  return promessa;
}

export function invalidarPlanilha() {
  cache = null;
}

/** Lê uma única linha crua (para conferir a versão antes de editar/excluir). */
export async function lerLinhaCrua(abaNome, linha) {
  const ultimaColuna = abaNome === ABAS.credito ? 'J' : abaNome === ABAS.vr ? 'G' : 'I';
  const [valores] = await lerIntervalos([`'${abaNome}'!A${linha}:${ultimaColuna}${linha}`]);
  return valores[0] || [];
}
