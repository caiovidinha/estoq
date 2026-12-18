// Cálculos financeiros puros sobre o snapshot da planilha.
// Nada aqui acessa rede: tudo é testável com dados de exemplo.
import {
  diasNoMes, partesISO, somarDias, diasEntre, isoDe, competenciaAtual, somarMeses,
  MESES,
} from './format.js';
import { pagamentosDoItem } from './casamento.js';
import { INICIO_FLUXO, CATEGORIA_CARTAO, CATEGORIA_INVESTIMENTO, CATEGORIA_TRANSFERENCIA } from './config.js';

const lower = (s) => String(s || '').toLowerCase();
const ehCartao = (l) => lower(l.categoria) === CATEGORIA_CARTAO;
const ehInvestimento = (l) => lower(l.categoria) === CATEGORIA_INVESTIMENTO;
export const ehTransferencia = (l) => lower(l.categoria) === CATEGORIA_TRANSFERENCIA;
const soma = (lista, f = (l) => l.valor) => lista.reduce((s, l) => s + f(l), 0);
const arred = (n) => Math.round(n * 100) / 100 || 0; // evita -0

export function ordenarPorData(lista, direcao = 'desc') {
  const fator = direcao === 'desc' ? -1 : 1;
  return [...lista].sort((a, b) => {
    if (a.data !== b.data) return (a.data < b.data ? -1 : 1) * fator;
    return (Number(a.id.split(':')[1]) - Number(b.id.split(':')[1])) * fator;
  });
}

// ─── Filtro de lançamentos ───────────────────────────────────────────────────

/**
 * Liga as duas pontas de cada transferência (saída numa conta, entrada na outra: mesma data,
 * valor e descrição, categoria Transferência) em l.transferencia = { de, para, par, lado }.
 */
export function parearTransferencias(lancamentos) {
  const saidas = new Map();
  const chave = (l) => `${l.data}|${Math.abs(l.valor).toFixed(2)}|${lower(l.detalhes)}`;
  const lista = lancamentos.filter((l) => l.fonte === 'conta' && ehTransferencia(l));
  lista.filter((l) => l.tipo === 'DESPESA').forEach((l) => {
    const k = chave(l);
    if (!saidas.has(k)) saidas.set(k, []);
    saidas.get(k).push(l);
  });
  lista.filter((l) => l.tipo === 'RECEITA').forEach((entrada) => {
    const saida = saidas.get(chave(entrada))?.shift();
    if (!saida) return;
    const t = { de: saida.conta, para: entrada.conta };
    saida.transferencia = { ...t, par: entrada.id, lado: 'saida' };
    entrada.transferencia = { ...t, par: saida.id, lado: 'entrada' };
  });
  return lancamentos;
}

export function filtrarLancamentos(lancamentos, f = {}) {
  const busca = lower(f.busca).trim();
  return lancamentos.filter((l) => {
    // Transferência aparece uma vez só (pela saída), a não ser que se filtre pela conta de destino
    if (l.transferencia && (f.tipo || (l.transferencia.lado === 'entrada' && !f.conta))) return false;
    if (f.fonte && f.fonte !== 'todas' && l.fonte !== f.fonte) return false;
    if (f.tipo && l.tipo !== f.tipo) return false;
    if (f.situacao === 'efetivado' && !l.efetivado) return false;
    if (f.situacao === 'pendente' && l.efetivado) return false;
    if (f.competencia && l.competencia !== f.competencia) return false;
    if (f.de && (!l.data || l.data < f.de)) return false;
    if (f.ate && (!l.data || l.data > f.ate)) return false;
    if (f.categoria && l.categoria !== f.categoria) return false;
    if (f.conta && l.conta !== f.conta) return false;
    if (busca) {
      const alvo = lower(`${l.categoria} ${l.detalhes} ${l.conta}`);
      if (!alvo.includes(busca)) return false;
    }
    return true;
  });
}

// ─── Cartões ─────────────────────────────────────────────────────────────────

/** Para cada cartão: limite, valor comprometido (tudo não pago) e faturas por mês. */
export function resumoCartoes(snapshot, hoje) {
  const compHoje = competenciaAtual(hoje);
  const credito = snapshot.lancamentos.filter((l) => l.fonte === 'credito');
  const nomes = new Set(snapshot.config.cartoes.map((c) => c.nome));
  credito.forEach((l) => l.conta && nomes.add(l.conta));

  return [...nomes].map((nome) => {
    const limite = snapshot.config.cartoes.find((c) => c.nome === nome)?.limite || 0;
    const doCartao = credito.filter((l) => l.conta === nome);
    // Só o que já foi cobrado ocupa limite (assinaturas lançadas para meses futuros não)
    const abertos = doCartao.filter((l) => !l.efetivado && (!l.data || l.data <= hoje));
    const comprometido = -soma(abertos);

    const porComp = {};
    doCartao.forEach((l) => {
      if (!l.competencia) return;
      const f = (porComp[l.competencia] ||= { competencia: l.competencia, total: 0, aberto: 0, qtd: 0 });
      f.total += -l.valor;
      f.qtd += 1;
      if (!l.efetivado) f.aberto += -l.valor;
    });
    const faturas = Object.values(porComp)
      .map((f) => ({ ...f, total: arred(f.total), aberto: arred(f.aberto), paga: f.aberto <= 0.005 }))
      .sort((a, b) => (a.competencia < b.competencia ? -1 : 1));

    // Fatura "da vez": a mais antiga ainda em aberto; se nada aberto, a do mês atual
    const proxima = faturas.find((f) => !f.paga) || faturas.find((f) => f.competencia === compHoje) || null;

    return {
      nome,
      limite,
      comprometido: arred(comprometido),
      disponivel: arred(Math.max(0, limite - comprometido)),
      usoPct: limite > 0 ? Math.min(1, comprometido / limite) : 0,
      proximaFatura: proxima,
      faturas,
      ativo: doCartao.length > 0 || limite > 0,
    };
  }).filter((c) => c.ativo);
}

// ─── Visão geral ─────────────────────────────────────────────────────────────

export function resumoGeral(snapshot, hoje) {
  const { ano, mes, dia } = partesISO(hoje);
  const comp = competenciaAtual(hoje);
  const diasRestantes = diasNoMes(ano, mes) - dia + 1;

  // Quanto dá pra gastar por dia: saldo projetado do fim do mês (aba Mensal) ÷ dias restantes
  const proj = snapshot.projecaoMensal.find((p) => p.competencia === comp);
  const baseMes = proj ? proj.saldoProjetado : snapshot.saldos.conta;
  const porDia = baseMes > 0 ? baseMes / diasRestantes : 0;

  // Vale benefícios: até o próximo crédito previsto
  const proxVR = ordenarPorData(
    snapshot.lancamentos.filter((l) => l.fonte === 'vr' && l.tipo === 'RECEITA' && !l.efetivado && l.data >= hoje),
    'asc',
  )[0];
  const diasVR = proxVR ? Math.max(1, diasEntre(hoje, proxVR.data)) : null;

  const pendentesConta = snapshot.lancamentos.filter((l) => l.fonte !== 'credito' && !l.efetivado && l.data);
  const atrasados = pendentesConta.filter((l) => l.data < hoje);
  const proximos = ordenarPorData(
    pendentesConta.filter((l) => l.data >= hoje && diasEntre(hoje, l.data) <= 10),
    'asc',
  );

  const recentes = ordenarPorData(snapshot.lancamentos.filter((l) => l.efetivado && l.data && l.data <= hoje)).slice(0, 8);
  const ultimoLancamento = recentes[0]?.data || null;

  const cartoes = resumoCartoes(snapshot, hoje);

  return {
    hoje,
    conta: {
      saldo: snapshot.saldos.conta,
      porConta: snapshot.saldos.porConta,
      saldoProjetadoMes: proj ? proj.saldoProjetado : null,
      porDia: arred(porDia),
      porSemana: diasRestantes >= 7 ? arred(porDia * 7) : null,
      diasRestantes,
    },
    vr: {
      saldo: snapshot.saldos.vr,
      proximoCredito: proxVR ? { data: proxVR.data, valor: proxVR.valor } : null,
      porDia: diasVR ? arred(Math.max(0, snapshot.saldos.vr) / diasVR) : null,
    },
    cartoes: {
      limiteTotal: soma(cartoes, (c) => c.limite),
      disponivelTotal: arred(soma(cartoes, (c) => c.disponivel)),
      comprometidoTotal: arred(soma(cartoes, (c) => c.comprometido)),
      lista: cartoes.map(({ faturas, ...c }) => c),
    },
    atrasados: {
      qtd: atrasados.length,
      entradas: arred(soma(atrasados.filter((l) => l.valor > 0))),
      saidas: arred(soma(atrasados.filter((l) => l.valor < 0))),
      maisAntigo: ordenarPorData(atrasados, 'asc')[0]?.data || null,
    },
    proximos: proximos.slice(0, 8),
    recentes,
    ultimoLancamento,
    diasSemLancar: ultimoLancamento ? diasEntre(ultimoLancamento, hoje) : null,
  };
}

// ─── Fluxo diário da conta (Saldos / Horizonte) ──────────────────────────────

/**
 * Classifica um lançamento da conta nos grupos usados pelo fluxo:
 * receitas, fixas (contas recorrentes), diarios (gastos variáveis),
 * economias (aportes em investimentos) e cartao (pagamento de faturas).
 */
export function grupoDoLancamento(l) {
  if (ehInvestimento(l)) return 'economias';
  if (ehCartao(l)) return 'cartao';
  if (l.tipo === 'RECEITA') return 'receitas';
  return l.fixa ? 'fixas' : 'diarios';
}
export const GRUPOS = ['receitas', 'fixas', 'diarios', 'economias', 'cartao'];

/**
 * Saldo dia a dia da conta entre `de` e `ate`.
 *  - Até hoje: saldo real reconstruído a partir do saldo atual da planilha.
 *  - Depois de hoje: projeção com os lançamentos pendentes + previsão de gasto diário
 *    nos dias sem gasto variável lançado. Pendências atrasadas entram no dia de hoje.
 */
export function fluxoDiario(snapshot, { de, ate, hoje, diarioPrevisto }) {
  const alvo = diarioPrevisto ?? snapshot.diario.alvo ?? 0;
  const conta = snapshot.lancamentos.filter((l) => l.fonte === 'conta' && l.data);
  const saldoAtual = snapshot.saldos.conta;

  const porDia = new Map();
  const bucket = (d) => {
    if (!porDia.has(d)) porDia.set(d, { receitas: 0, fixas: 0, diarios: 0, economias: 0, cartao: 0, itens: 0, pendentes: 0 });
    return porDia.get(d);
  };
  for (const l of conta) {
    // Transferências entre contas se anulam no saldo total
    if (ehTransferencia(l)) continue;
    // Pendência atrasada é tratada como se acontecesse hoje
    const dia = !l.efetivado && l.data < hoje ? hoje : l.data;
    const b = bucket(dia);
    // Grupos guardam valores positivos; receitas somam, o resto subtrai
    const g = grupoDoLancamento(l);
    b[g] += g === 'receitas' ? l.valor : -l.valor;
    b.itens += 1;
    if (!l.efetivado) b.pendentes += l.valor;
  }

  // Saldo real no fim de cada dia passado = saldo atual − efetivados posteriores
  const efetivadosDepois = (d) => soma(conta.filter((l) => l.efetivado && l.data > d));
  const pendenteAteHoje = soma(conta.filter((l) => !l.efetivado && l.data <= hoje));

  const dias = [];
  let saldoProjetado = saldoAtual + pendenteAteHoje;
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    const b = porDia.get(d) || { receitas: 0, fixas: 0, diarios: 0, economias: 0, cartao: 0, itens: 0, pendentes: 0 };
    const futuro = d > hoje;
    const previsto = futuro && b.diarios === 0 && d >= INICIO_FLUXO;
    const diarios = previsto ? alvo : b.diarios;
    let saldo;
    if (!futuro) {
      saldo = d === hoje ? saldoAtual + pendenteAteHoje : saldoAtual - efetivadosDepois(d);
    } else {
      saldoProjetado += b.pendentes - (previsto ? alvo : 0);
      saldo = saldoProjetado;
    }
    dias.push({
      data: d,
      receitas: arred(b.receitas),
      fixas: arred(b.fixas),
      diarios: arred(diarios),
      diarioPrevisto: previsto,
      economias: arred(b.economias),
      cartao: arred(b.cartao),
      resultado: arred(b.receitas - b.fixas - diarios - b.economias - b.cartao),
      saldo: arred(saldo),
      futuro,
      itens: b.itens,
    });
  }
  // Se o período começa depois de hoje, o saldo precisa considerar os dias entre hoje e `de`
  if (de > hoje && dias.length) {
    const antes = fluxoDiario(snapshot, { de: somarDias(hoje, 1), ate: somarDias(de, -1), hoje, diarioPrevisto: alvo });
    const base = antes.length ? antes[antes.length - 1].saldo : saldoAtual + pendenteAteHoje;
    const desloc = base - (saldoAtual + pendenteAteHoje);
    dias.forEach((x) => { x.saldo = arred(x.saldo + desloc); });
  }
  return dias;
}

/** Fim de mês projetado para os próximos N meses (Horizonte). */
export function horizonte(snapshot, { hoje, meses, diarioPrevisto }) {
  const comp0 = competenciaAtual(hoje);
  const [a0, m0] = comp0.split('-').map(Number);
  const fim = somarMeses(comp0, meses - 1);
  const [af, mf] = fim.split('-').map(Number);
  const dias = fluxoDiario(snapshot, {
    de: isoDe(a0, m0, 1), ate: isoDe(af, mf, diasNoMes(af, mf)), hoje, diarioPrevisto,
  });
  const out = [];
  for (let i = 0; i < meses; i++) {
    const comp = somarMeses(comp0, i);
    const doMes = dias.filter((d) => d.data.startsWith(comp));
    const minimo = doMes.reduce((m, d) => (d.saldo < m.saldo ? d : m), doMes[0]);
    out.push({
      competencia: comp,
      saldoFinal: doMes[doMes.length - 1].saldo,
      menorSaldo: minimo.saldo,
      diaMenorSaldo: minimo.data,
      resultado: arred(soma(doMes, (d) => d.resultado)),
      dias: doMes.map((d) => ({ data: d.data, saldo: d.saldo })),
    });
  }
  return out;
}

/** Totais do mês para a conta, com a mesma classificação do fluxo. */
export function totaisDoMes(snapshot, { ano, mes, hoje, diarioPrevisto }) {
  const de = isoDe(ano, mes, 1);
  const ate = isoDe(ano, mes, diasNoMes(ano, mes));
  const dias = fluxoDiario(snapshot, { de, ate, hoje, diarioPrevisto });
  const t = { receitas: 0, fixas: 0, diarios: 0, diariosReais: 0, economias: 0, cartao: 0 };
  // Antes de INICIO_FLUXO a coluna FIXA não era usada: esses dias ficam fora dos totais
  dias.filter((d) => d.data >= INICIO_FLUXO).forEach((d) => {
    t.receitas += d.receitas;
    t.fixas += d.fixas;
    t.diarios += d.diarios;
    if (!d.diarioPrevisto) t.diariosReais += d.diarios;
    t.economias += d.economias;
    t.cartao += d.cartao;
  });
  const inicio = de < INICIO_FLUXO ? INICIO_FLUXO : de;
  const ultimoReal = hoje < ate ? hoje : ate;
  const diasDecorridos = ultimoReal >= inicio ? diasEntre(inicio, ultimoReal) + 1 : 0;
  const custoDeVida = t.fixas + t.diarios + t.cartao;
  return {
    competencia: `${ano}-${String(mes).padStart(2, '0')}`,
    receitas: arred(t.receitas),
    fixas: arred(t.fixas),
    diarios: arred(t.diarios),
    diariosReais: arred(t.diariosReais),
    economias: arred(t.economias),
    cartao: arred(t.cartao),
    custoDeVida: arred(custoDeVida),
    sobra: arred(t.receitas - custoDeVida - t.economias),
    taxaPoupanca: t.receitas > 0 ? t.economias / t.receitas : 0,
    diarioMedio: diasDecorridos > 0 ? arred(t.diariosReais / diasDecorridos) : 0,
    diasDecorridos,
    dias,
  };
}

export function totaisDoAno(snapshot, { ano, hoje, diarioPrevisto }) {
  const meses = Array.from({ length: 12 }, (_, i) => {
    const { dias, ...t } = totaisDoMes(snapshot, { ano, mes: i + 1, hoje, diarioPrevisto });
    return { ...t, nome: MESES[i] };
  });
  const campos = ['receitas', 'fixas', 'diarios', 'diariosReais', 'economias', 'cartao', 'custoDeVida', 'sobra'];
  const totais = Object.fromEntries(campos.map((c) => [c, arred(soma(meses, (m) => m[c]))]));
  totais.taxaPoupanca = totais.receitas > 0 ? totais.economias / totais.receitas : 0;
  return { ano, meses, totais };
}

// ─── Relatórios por categoria ────────────────────────────────────────────────

/**
 * Receitas e despesas efetivadas no período, de todas as fontes.
 * Pagamentos de fatura ("Cartão") ficam de fora para não contar o gasto duas vezes:
 * as compras já aparecem no extrato do crédito.
 */
export function relatorio(snapshot, { de, ate, fontes = ['conta', 'credito', 'vr'], incluirPendentes = false }) {
  const base = snapshot.lancamentos.filter((l) => fontes.includes(l.fonte) && !ehCartao(l) && !ehTransferencia(l)
    && (incluirPendentes || l.efetivado || l.fonte === 'credito'));
  const noPeriodo = (ini, fim) => base.filter((l) => l.data && l.data >= ini && l.data <= fim);
  const atual = noPeriodo(de, ate);

  const duracao = diasEntre(de, ate) + 1;
  const antIni = somarDias(de, -duracao);
  const antFim = somarDias(de, -1);
  const anterior = noPeriodo(antIni, antFim);

  const agrupar = (lista, tipo) => {
    const mapa = {};
    lista.filter((l) => l.tipo === tipo).forEach((l) => {
      const c = (mapa[l.categoria || 'Sem categoria'] ||= { categoria: l.categoria || 'Sem categoria', total: 0, qtd: 0 });
      c.total += Math.abs(l.valor);
      c.qtd += 1;
    });
    return mapa;
  };
  const montar = (tipo) => {
    const agora = agrupar(atual, tipo);
    const antes = agrupar(anterior, tipo);
    const total = soma(Object.values(agora), (c) => c.total);
    return Object.values(agora)
      .map((c) => ({
        ...c,
        total: arred(c.total),
        pct: total > 0 ? c.total / total : 0,
        anterior: arred(antes[c.categoria]?.total || 0),
      }))
      .sort((a, b) => b.total - a.total);
  };

  const totalTipo = (lista, tipo) => arred(soma(lista.filter((l) => l.tipo === tipo), (l) => Math.abs(l.valor)));
  const despesas = totalTipo(atual, 'DESPESA');
  const receitas = totalTipo(atual, 'RECEITA');

  // Série diária de despesas
  const serie = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    serie.push({ data: d, despesas: arred(soma(atual.filter((l) => l.data === d && l.tipo === 'DESPESA'), (l) => -l.valor)) });
  }

  const porFonte = Object.fromEntries(fontes.map((f) => [f, totalTipo(atual.filter((l) => l.fonte === f), 'DESPESA')]));

  return {
    de, ate, duracao,
    receitas,
    despesas,
    resultado: arred(receitas - despesas),
    mediaDiaria: arred(despesas / duracao),
    anterior: {
      de: antIni, ate: antFim,
      receitas: totalTipo(anterior, 'RECEITA'),
      despesas: totalTipo(anterior, 'DESPESA'),
    },
    categoriasDespesa: montar('DESPESA'),
    categoriasReceita: montar('RECEITA'),
    porFonte,
    maioresGastos: [...atual].filter((l) => l.tipo === 'DESPESA').sort((a, b) => a.valor - b.valor).slice(0, 10),
    serie,
  };
}

// ─── Assinaturas ─────────────────────────────────────────────────────────────

const normal = (s) => lower(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Lançamentos de crédito previstos para as assinaturas numa competência, marcando os já lançados. */
export function assinaturasDoMes(snapshot, competencia) {
  const [ano, mes] = competencia.split('-').map(Number);
  const anterior = somarMeses(competencia, -1);
  const [anoAnt, mesAnt] = anterior.split('-').map(Number);
  const cartoes = snapshot.config.cartoes.map((c) => c.nome);
  const cartaoReal = (nome) => cartoes.find((c) => normal(c) === normal(nome)) || nome;

  const jaLancadas = snapshot.lancamentos.filter((l) => l.fonte === 'credito' && l.competencia === competencia);

  return snapshot.assinaturas.map((a) => {
    const [aa, mm] = a.faturaAnterior ? [anoAnt, mesAnt] : [ano, mes];
    const dia = Math.min(a.dia, diasNoMes(aa, mm));
    const cartao = cartaoReal(a.cartao);
    const lancada = jaLancadas.find((l) => normal(l.detalhes) === normal(a.nome) && normal(l.conta) === normal(cartao));
    return {
      ...a,
      cartao,
      lancamento: {
        fonte: 'credito',
        tipo: 'DESPESA',
        categoria: 'Assinaturas',
        valor: -Math.abs(a.valor),
        data: isoDe(aa, mm, dia),
        competencia,
        detalhes: a.nome,
        situacao: 'A pagar',
        conta: cartao,
        fixa: true,
      },
      lancadaId: lancada?.id || null,
    };
  });
}

// ─── Dívidas ─────────────────────────────────────────────────────────────────

export function resumoDividas(snapshot) {
  const lista = snapshot.dividas.map((d) => ({
    ...d,
    progresso: d.parcelas > 0 ? d.pagas / d.parcelas : 0,
    faltam: Math.max(0, d.parcelas - d.pagas),
    desconto: d.restante > 0 ? Math.max(0, d.restante - d.quitacao) : 0,
  }));
  return {
    lista,
    totalRestante: arred(soma(lista, (d) => d.restante)),
    totalQuitacao: arred(soma(lista, (d) => d.quitacao)),
    parcelasMensais: arred(soma(lista.filter((d) => d.faltam > 0), (d) => d.parcela)),
    atrasadas: lista.filter((d) => lower(d.status) === 'atrasado').length,
  };
}

// ─── Casamento ───────────────────────────────────────────────────────────────

/**
 * Orçamento do casamento e se o dinheiro chega até a data.
 * "Falta" já desconta o que está agendado na conta (que entra na projeção do saldo).
 */
export function resumoCasamento(snapshot, { hoje, reserva = 0, diarioPrevisto }) {
  const { data, itens, formatoInvalido = false } = snapshot.casamento || { itens: [] };
  const nossos = itens.filter((i) => lower(i.quemPaga) === 'nós' || lower(i.quemPaga) === 'nos');
  const somaDe = (lista, campo) => arred(soma(lista, (i) => i[campo]));
  const totais = {
    total: somaDe(nossos, 'valor'),
    pago: somaDe(nossos, 'pago'),
    agendado: somaDe(nossos, 'agendado'),
    falta: somaDe(nossos, 'falta'),
    outros: somaDe(itens.filter((i) => !nossos.includes(i)), 'valor'),
  };

  let viabilidade = null;
  if (data && data > hoje) {
    const vespera = somarDias(data, -1);
    const dias = fluxoDiario(snapshot, { de: hoje, ate: vespera, hoje, diarioPrevisto });
    const saldoNaVespera = dias.length ? dias[dias.length - 1].saldo : snapshot.saldos.conta;
    const menor = dias.reduce((m, d) => (d.saldo < m.saldo ? d : m), dias[0] || { saldo: saldoNaVespera, data: hoje });
    const meses = Math.max(1, diasEntre(competenciaAtual(hoje) + '-01', data.slice(0, 7) + '-01') / 30.4);
    const folga = arred(saldoNaVespera - reserva - totais.falta);
    viabilidade = {
      saldoNaVespera: arred(saldoNaVespera),
      menorSaldo: arred(menor.saldo),
      diaMenorSaldo: menor.data,
      folga,
      mesesAteOCasamento: Math.round(meses),
      guardarPorMes: arred(totais.falta / Math.max(1, Math.round(meses))),
      cortePorMes: folga < 0 ? arred(-folga / Math.max(1, Math.round(meses))) : 0,
    };
  }

  return {
    data,
    formatoInvalido,
    diasAte: data ? diasEntre(hoje, data) : null,
    totais,
    progresso: totais.total > 0 ? totais.pago / totais.total : 0,
    viabilidade,
    itens: itens.map((i) => ({ ...i, nosso: nossos.includes(i), pagamentos: pagamentosDoItem(snapshot.lancamentos, i.item) })),
    proximos: itens.flatMap((i) => pagamentosDoItem(snapshot.lancamentos, i.item)
      .filter((l) => !l.efetivado && l.fonte === 'conta')
      .map((l) => ({ ...l, item: i.item })))
      .sort((a, b) => a.data.localeCompare(b.data)),
  };
}
