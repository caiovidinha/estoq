// Plano de quitação de dívidas: simulação mês a mês com antecipações.
// Funções puras, usadas na tela Dívidas e nos testes.

/** Valor presente de n parcelas iguais à taxa r ao mês. */
export function valorPresente(parcela, n, r) {
  if (n <= 0) return 0;
  if (r <= 0) return parcela * n;
  return parcela * ((1 - (1 + r) ** -n) / r);
}

/**
 * Taxa de juros mensal embutida: a taxa em que as parcelas restantes valem
 * exatamente o valor de quitação informado. Sem desconto para quitar, a taxa é zero.
 */
export function taxaImplicita(parcela, n, quitacao) {
  if (!(parcela > 0) || !(n > 0) || !(quitacao > 0)) return 0;
  if (quitacao >= parcela * n - 0.01) return 0;
  let lo = 0;
  let hi = 0.5;
  for (let i = 0; i < 100; i++) {
    const meio = (lo + hi) / 2;
    if (valorPresente(parcela, n, meio) > quitacao) lo = meio; else hi = meio;
  }
  return (lo + hi) / 2;
}

/** Converte taxa mensal em anual equivalente. */
export const taxaAnual = (mensal) => (1 + mensal) ** 12 - 1;

/**
 * Simula a quitação.
 * dividas: [{ id, nome, saldo (quanto custa quitar hoje), parcela, taxa (a.m.) }]
 * extraMensal: valor a mais por mês para antecipar
 * estrategia: 'avalanche' (maior taxa primeiro) | 'bolaDeNeve' (menor saldo primeiro)
 * rolar: quando uma dívida acaba, a parcela dela passa a reforçar o extra
 * aporteInicial: valor usado hoje (mês 0) para antecipar, antes da primeira parcela
 * inicioExtra: mês a partir do qual o extra (e as parcelas liberadas) vai para as dívidas
 */
export function simular(dividas, { extraMensal = 0, aporteInicial = 0, inicioExtra = 1, estrategia = 'avalanche', rolar = true, maxMeses = 600 } = {}) {
  const ds = dividas
    .filter((d) => d.saldo > 0.005 && d.parcela > 0)
    .map((d) => ({ ...d, restante: d.saldo, pago: 0, juros: 0, quitadaEm: null }));
  const antecipacoes = []; // [{ mes, id, nome, valor }]
  let liberado = 0;

  const antecipar = (mes, valor) => {
    let caixa = valor;
    const fila = ds.filter((d) => d.quitadaEm == null).sort(ordem(estrategia));
    for (const d of fila) {
      if (caixa <= 0.005) break;
      const v = Math.min(caixa, d.restante);
      d.restante -= v;
      d.pago += v;
      caixa -= v;
      antecipacoes.push({ mes, id: d.id, nome: d.nome, valor: arred(v) });
      if (d.restante <= 0.005) {
        d.restante = 0;
        d.quitadaEm = mes;
        if (rolar) liberado += d.parcela;
      }
    }
  };

  if (aporteInicial > 0) antecipar(0, aporteInicial);
  const serie = [{ mes: 0, saldo: arred(soma(ds.map((d) => d.restante))) }];

  for (let mes = 1; mes <= maxMeses && ds.some((d) => d.quitadaEm == null); mes++) {
    // 1) Juros do mês e parcela normal de cada dívida
    for (const d of ds) {
      if (d.quitadaEm != null) continue;
      const juros = d.restante * (d.taxa || 0);
      d.restante += juros;
      d.juros += juros;
      const p = Math.min(d.parcela, d.restante);
      d.restante -= p;
      d.pago += p;
      if (d.restante <= 0.005) {
        d.restante = 0;
        d.quitadaEm = mes;
        if (rolar) liberado += d.parcela;
      }
    }
    // 2) Extra do mês (mais parcelas já liberadas) antecipa na ordem da estratégia
    if (mes >= inicioExtra) antecipar(mes, extraMensal + (rolar ? liberado : 0));
    serie.push({ mes, saldo: arred(soma(ds.map((d) => d.restante))) });
  }

  const meses = Math.max(0, ...ds.map((d) => d.quitadaEm || 0));
  return {
    meses,
    totalPago: arred(soma(ds.map((d) => d.pago))),
    jurosPagos: arred(soma(ds.map((d) => d.juros))),
    porDivida: ds.map(({ id, nome, quitadaEm, pago, juros }) => ({ id, nome, quitadaEm, pago: arred(pago), juros: arred(juros) })),
    antecipacoes,
    serie,
  };
}

/** Compara o plano com seguir só as parcelas normais. */
export function planoDeQuitacao(dividas, opcoes) {
  const semPlano = simular(dividas, { ...opcoes, extraMensal: 0, aporteInicial: 0, rolar: false });
  const comPlano = simular(dividas, opcoes);
  return {
    semPlano,
    comPlano,
    mesesAMenos: semPlano.meses - comPlano.meses,
    economia: arred(semPlano.totalPago - comPlano.totalPago),
  };
}

function ordem(estrategia) {
  if (estrategia === 'bolaDeNeve') return (a, b) => a.restante - b.restante || b.taxa - a.taxa;
  return (a, b) => b.taxa - a.taxa || a.restante - b.restante;
}
function soma(l) { return l.reduce((t, v) => t + v, 0); }
function arred(n) { return Math.round(n * 100) / 100 || 0; }
