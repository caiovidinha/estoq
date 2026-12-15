// Testes dos cálculos: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseValor, competenciaDe, serialParaISO, somarMeses, brl, diasEntre,
} from '../src/lib/format.js';
import {
  resumoCartoes, fluxoDiario, totaisDoMes, relatorio, assinaturasDoMes, filtrarLancamentos, resumoGeral, resumoCasamento,
} from '../src/lib/finance.js';
import { montarSnapshot, normalizarLinha, parseId, versaoDaLinha } from '../src/server/planilha.js';

const serial = (iso) => {
  const [a, m, d] = iso.split('-').map(Number);
  return (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
};

test('parseValor entende formatos brasileiros', () => {
  assert.equal(parseValor('R$ 1.234,56'), 1234.56);
  assert.equal(parseValor('-R$ 10,00'), -10);
  assert.equal(parseValor('1234.5'), 1234.5);
  assert.equal(parseValor('15.858'), 15858);
  assert.equal(parseValor('1.234.567'), 1234567);
  assert.equal(parseValor('12.5'), 12.5);
  assert.equal(parseValor(''), 0);
  assert.equal(parseValor(42), 42);
});

test('brl formata com espaço comum', () => {
  assert.equal(brl(1234.5), 'R$ 1.234,50');
  assert.equal(brl(-3), '-R$ 3,00');
});

test('serialParaISO', () => {
  assert.equal(serialParaISO(46023), '2026-01-01');
  assert.equal(serialParaISO(serial('2026-12-14')), '2026-12-14');
});

test('competência resolve a virada do ano', () => {
  assert.equal(competenciaDe('01 - JANEIRO', '2026-12-30'), '2027-01');
  assert.equal(competenciaDe('12 - DEZEMBRO', '2027-01-03'), '2026-12');
  assert.equal(competenciaDe('07 - JULHO', '2026-06-29'), '2026-07');
  assert.equal(competenciaDe('04 - ABRIL', '2026-07-18', 2027), '2027-04');
  assert.equal(somarMeses('2026-11', 3), '2027-02');
  assert.equal(somarMeses('2026-01', -1), '2025-12');
});

test('ids e versão de linha', () => {
  assert.deepEqual(parseId('C:12'), { fonte: 'credito', aba: 'Extrato Crédito', linha: 12 });
  assert.equal(parseId('X:1'), null);
  assert.notEqual(versaoDaLinha(['a', 1]), versaoDaLinha(['a', 2]));
});

test('normalizarLinha descarta linhas vazias e marca faturas', () => {
  assert.equal(normalizarLinha('conta', [], 5), null);
  const l = normalizarLinha('conta', ['DESPESA', 'Cartão', -100, serial('2026-08-01'), '08 - AGOSTO', 'Fatura Nubank', 'A pagar', 'Conta Nubank', true], 7);
  assert.equal(l.id, 'E:7');
  assert.equal(l.fatura, true);
  assert.equal(l.efetivado, false);
  assert.equal(l.competencia, '2026-08');
});

// ─── Snapshot de exemplo ─────────────────────────────────────────────────────
const H = ['h'];
function exemplo() {
  const extrato = [H,
    ['RECEITA', 'Salário', 5000, serial('2026-12-05'), '12 - DEZEMBRO', 'Empresa', 'Recebido', 'Conta Nubank', true],
    ['DESPESA', 'Alimentação', -100, serial('2026-12-06'), '12 - DEZEMBRO', 'Mercado', 'Pago', 'Conta Nubank', false],
    ['DESPESA', 'Telefone', -50, serial('2026-12-10'), '12 - DEZEMBRO', 'Claro', 'A pagar', 'Conta Nubank', true], // atrasado
    ['DESPESA', 'Aluguel', -1000, serial('2026-12-20'), '12 - DEZEMBRO', 'Casa', 'A pagar', 'Conta Nubank', true],
    ['DESPESA', 'Cartão', -300, serial('2026-12-15'), '12 - DEZEMBRO', 'Fatura Nubank Caio', 'A pagar', 'Conta Nubank', true],
    ['DESPESA', 'Investimentos', -200, serial('2026-12-07'), '12 - DEZEMBRO', 'CDB', 'Pago', 'Conta Nubank', true],
  ];
  const credito = [H,
    ['DESPESA', 'Lazer', -120, serial('2026-11-20'), '12 - DEZEMBRO', 'Cinema', 'A pagar', 'Nubank Caio', false, 2026],
    ['DESPESA', 'Assinaturas', -30, serial('2026-11-05'), '12 - DEZEMBRO', 'Spotify', 'A pagar', 'Nubank Caio', true, 2026],
    ['DESPESA', 'Lazer', -80, serial('2026-10-20'), '11 - NOVEMBRO', 'Show', 'Pago', 'Nubank Caio', false, 2026],
  ];
  const vr = [H,
    ['RECEITA', 'Saldo', 800, serial('2026-12-01'), '12 - DEZEMBRO', 'Dez', 'Recebido'],
    ['DESPESA', 'Alimentação', -40, serial('2026-12-08'), '12 - DEZEMBRO', 'Almoço', 'Pago'],
    ['RECEITA', 'Saldo', 800, serial('2027-01-01'), '01 - JANEIRO', 'Jan', 'A receber'],
  ];
  const api = [['Saldo', 'Saldo VR'], [3700, 760]];
  const config = [['Categorias', '', '', 'Contas', 'Cartões', 'Ícones', 'Mês'],
    ['Alimentação', '', '', 'Conta Nubank', 'Nubank Caio', 'BsCart3'],
    ['Lazer', '', '', '', 'PicPay Caio', 'BsController'],
  ];
  const cartoes = [['Cartão', 'Limite'], ['Nubank Caio', 1000], ['PicPay Caio', 500]];
  const mensal = [['Mês', 'Ano', 'Saldo'], ['12 - DEZEMBRO', 2026, 2350], ['01 - JANEIRO', 2026, 5000]];
  const diario = [['Categoria', 'Previsão', 'Médio', '', 'Categorias', 'Prev', '', 'Diário Prev.', 30]];
  const assinaturas = [H,
    ['Música', 'Spotify', 30, 5, 1, 'Nubank Caio', 'Anterior'],
    ['Vídeo', 'Netflix', 40, 12, 1, 'nubank caio', 'Atual'],
  ];
  const pagamentos = [H];
  return montarSnapshot([extrato, credito, vr, api, config, cartoes, mensal, diario, assinaturas, pagamentos]);
}

test('montarSnapshot corrige o ano da aba Mensal', () => {
  const s = exemplo();
  assert.deepEqual(s.projecaoMensal.map((p) => p.competencia), ['2026-12', '2027-01']);
  assert.equal(s.projecaoMensal[1].anoNaPlanilha, 2026);
  assert.equal(s.diario.alvo, 30);
  assert.equal(s.lancamentos.length, 12);
});

test('cartões: comprometido soma tudo em aberto', () => {
  const s = exemplo();
  const [nubank, picpay] = resumoCartoes(s, '2026-12-14');
  assert.equal(nubank.nome, 'Nubank Caio');
  assert.equal(nubank.comprometido, 150);
  assert.equal(nubank.disponivel, 850);
  assert.equal(nubank.proximaFatura.competencia, '2026-12');
  assert.equal(nubank.faturas.find((f) => f.competencia === '2026-11').paga, true);
  assert.equal(picpay.comprometido, 0);
});

test('resumo geral: gasto por dia usa projeção do mês e conta atrasados', () => {
  const s = exemplo();
  const r = resumoGeral(s, '2026-12-14');
  assert.equal(r.conta.diasRestantes, 18);
  assert.equal(r.conta.porDia, Math.round((2350 / 18) * 100) / 100);
  assert.equal(r.atrasados.qtd, 1);
  assert.equal(r.atrasados.saidas, -50);
  assert.equal(r.vr.proximoCredito.data, '2027-01-01');
  assert.equal(r.vr.porDia, Math.round((760 / 18) * 100) / 100);
  assert.equal(r.proximos.length, 2); // fatura dia 15 e aluguel dia 20
});

test('fluxo diário: passado reconstruído, futuro projetado', () => {
  const s = exemplo();
  const dias = fluxoDiario(s, { de: '2026-12-01', ate: '2026-12-31', hoje: '2026-12-14' });
  const dia = (d) => dias.find((x) => x.data === d);
  // Antes do salário: 3700 − 5000 + 100 + 200 = −1000
  assert.equal(dia('2026-12-04').saldo, -1000);
  assert.equal(dia('2026-12-05').saldo, 4000);
  // Hoje inclui o telefone atrasado
  assert.equal(dia('2026-12-14').saldo, 3650);
  // Dia 15: fatura (−300) + previsão diária (−30)
  assert.equal(dia('2026-12-15').saldo, 3320);
  assert.equal(dia('2026-12-15').diarioPrevisto, true);
  // Dia 20: aluguel −1000 (+ 5 dias de previsão)
  assert.equal(dia('2026-12-20').saldo, 3320 - 5 * 30 - 1000);
  assert.equal(dia('2026-12-31').saldo, 3320 - 16 * 30 - 1000);
});

test('fluxo começando no futuro mantém continuidade', () => {
  const s = exemplo();
  const dez = fluxoDiario(s, { de: '2026-12-01', ate: '2027-01-31', hoje: '2026-12-14' });
  const jan = fluxoDiario(s, { de: '2027-01-01', ate: '2027-01-31', hoje: '2026-12-14' });
  assert.equal(jan[0].saldo, dez.find((d) => d.data === '2027-01-01').saldo);
  assert.equal(jan.at(-1).saldo, dez.at(-1).saldo);
});

test('totais do mês', () => {
  const s = exemplo();
  const t = totaisDoMes(s, { ano: 2026, mes: 12, hoje: '2026-12-14' });
  assert.equal(t.receitas, 5000);
  assert.equal(t.economias, 200);
  assert.equal(t.cartao, 300);
  assert.equal(t.fixas, 1050);
  assert.equal(t.diariosReais, 100);
  assert.equal(t.diarios, 100 + 17 * 30);
  assert.equal(t.taxaPoupanca, 200 / 5000);
});

test('relatório ignora pagamento de fatura e compara com período anterior', () => {
  const s = exemplo();
  const r = relatorio(s, { de: '2026-11-01', ate: '2026-11-30' });
  // Novembro: compras no crédito (120 + 30), fatura de cartão excluída
  assert.equal(r.despesas, 150);
  assert.equal(r.categoriasDespesa[0].categoria, 'Lazer');
  assert.equal(r.anterior.despesas, 80);
  assert.equal(r.serie.length, 30);
});

test('assinaturas do mês detectam o que já foi lançado', () => {
  const s = exemplo();
  const lista = assinaturasDoMes(s, '2026-12');
  const spotify = lista.find((a) => a.nome === 'Spotify');
  const netflix = lista.find((a) => a.nome === 'Netflix');
  assert.equal(spotify.lancamento.data, '2026-11-05');
  assert.ok(spotify.lancadaId);
  assert.equal(netflix.lancamento.data, '2026-12-12');
  assert.equal(netflix.cartao, 'Nubank Caio');
  assert.equal(netflix.lancadaId, null);
});

test('filtro por busca e situação', () => {
  const s = exemplo();
  assert.equal(filtrarLancamentos(s.lancamentos, { busca: 'claro' }).length, 1);
  assert.equal(filtrarLancamentos(s.lancamentos, { fonte: 'vr', situacao: 'pendente' }).length, 1);
  assert.equal(diasEntre('2026-12-14', '2027-01-01'), 18);
});

// ─── Escrita (sem rede: só monta as linhas) ──────────────────────────────────
import { linhasParaCriar, dividirParcelas, validarEntrada } from '../src/server/lancamentos.js';

test('dividirParcelas fecha os centavos', () => {
  assert.deepEqual(dividirParcelas(-100, 3), [-33.33, -33.33, -33.34]);
  assert.equal(dividirParcelas(1000, 12).reduce((a, b) => a + b, 0).toFixed(2), '1000.00');
});

test('linhas de crédito parcelado', () => {
  const { aba, linhas } = linhasParaCriar({
    fonte: 'credito', tipo: 'DESPESA', categoria: 'Compras', valor: 300, data: '2026-12-14',
    competencia: '2026-12', detalhes: 'Fone', conta: 'Nubank Caio', parcelas: 3,
  });
  assert.equal(aba, 'Extrato Crédito');
  assert.equal(linhas.length, 3);
  assert.deepEqual(linhas[0], ['DESPESA', 'Compras', -100, '14/12/2026', '12 - DEZEMBRO', 'Fone (1/3)', 'A pagar', 'Nubank Caio', false, 2026]);
  assert.deepEqual(linhas[2].slice(4, 6), ['02 - FEVEREIRO', 'Fone (3/3)']);
  assert.equal(linhas[2][9], 2027);
});

test('linha da conta e do VR', () => {
  const conta = linhasParaCriar({ fonte: 'conta', tipo: 'RECEITA', categoria: 'Salário', valor: '5000', data: '2026-12-30', competencia: '2027-01', conta: 'Conta Nubank', fixa: true, efetivado: false });
  assert.deepEqual(conta.linhas[0], ['RECEITA', 'Salário', 5000, '30/12/2026', '01 - JANEIRO', '', 'A receber', 'Conta Nubank', true]);
  const vr = linhasParaCriar({ fonte: 'vr', tipo: 'DESPESA', categoria: 'Alimentação', valor: -12.5, data: '2026-12-14' });
  assert.deepEqual(vr.linhas[0], ['DESPESA', 'Alimentação', -12.5, '14/12/2026', '12 - DEZEMBRO', '', 'Pago']);
});

test('validação recusa entradas ruins', () => {
  assert.throws(() => validarEntrada({ fonte: 'conta', tipo: 'DESPESA', valor: 0, data: '2026-12-14', categoria: 'x', conta: 'c' }), /valor/);
  assert.throws(() => validarEntrada({ fonte: 'credito', tipo: 'DESPESA', valor: 1, data: '2026-12-14', categoria: 'x' }), /cartão/);
  assert.throws(() => validarEntrada({ fonte: 'conta', tipo: 'DESPESA', valor: 1, data: '2026-12-14', categoria: 'x', conta: 'c', parcelas: 2 }), /crédito/);
});

test('limite do cartão ignora cobranças com data futura', () => {
  const s = exemplo();
  s.lancamentos.push({ ...s.lancamentos.find((l) => l.fonte === 'credito'), id: 'C:99', data: '2027-03-05', competencia: '2027-03', valor: -500 });
  const nubank = resumoCartoes(s, '2026-12-14').find((c) => c.nome === 'Nubank Caio');
  assert.equal(nubank.comprometido, 150);
});

test('casamento: totais só da nossa parte e viabilidade até a véspera', () => {
  const s = exemplo();
  s.casamento = {
    data: '2027-05-16',
    itens: [
      { linha: 2, item: 'Espaço', valor: 10000, pago: 2000, agendado: 1000, falta: 7000, quemPaga: 'Nós', status: 'Fechado' },
      { linha: 3, item: 'Vestido', valor: 5000, pago: 0, agendado: 0, falta: 5000, quemPaga: 'Eliezer', status: 'A definir' },
    ],
  };
  const r = resumoCasamento(s, { hoje: '2026-12-14', reserva: 1000 });
  assert.equal(r.totais.total, 10000);
  assert.equal(r.totais.falta, 7000);
  assert.equal(r.totais.outros, 5000);
  assert.equal(r.diasAte, 153);
  assert.equal(r.viabilidade.mesesAteOCasamento, 5);
  assert.equal(r.viabilidade.folga, Math.round((r.viabilidade.saldoNaVespera - 1000 - 7000) * 100) / 100);
});

test('transferências entre contas não contam como receita nem gasto', async () => {
  const { totaisDoMes, relatorio } = await import('../src/lib/finance.js');
  const l = (o) => ({ fonte: 'conta', efetivado: true, fixa: false, data: '2026-12-15', competencia: '2026-12', ...o });
  const snapshot = {
    saldos: { conta: 1000 }, diario: { alvo: 0 },
    lancamentos: [
      l({ tipo: 'DESPESA', categoria: 'Transferência', valor: -500, conta: 'Conta Inter' }),
      l({ tipo: 'RECEITA', categoria: 'Transferência', valor: 500, conta: 'Caixinha' }),
      l({ tipo: 'DESPESA', categoria: 'Alimentação', valor: -40, conta: 'Conta Inter' }),
    ],
  };
  const t = totaisDoMes(snapshot, { ano: 2026, mes: 12, hoje: '2026-12-31', diarioPrevisto: 0 });
  assert.equal(t.receitas, 0);
  assert.equal(t.diariosReais ?? t.diarios, 40);
  const r = relatorio(snapshot, { de: '2026-12-01', ate: '2026-12-31' });
  assert.equal(JSON.stringify(r).includes('Transferência'), false);
});
