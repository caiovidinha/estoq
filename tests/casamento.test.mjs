import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarPlano, somarMesesData, pagamentosDoItem } from '../src/lib/casamento.js';

const hoje = '2026-12-16';

test('entrada + Pix parcelado vira um pagamento por mês', () => {
  const { pagamentos, total, erro } = montarPlano({
    entrada: { valor: 1000, data: '2026-12-16', conta: 'Conta Nubank', paga: true },
    restante: { valor: 4400, forma: 'pix', parcelas: 3, data: '2027-01-31', conta: 'Conta Nubank' },
  }, hoje);
  assert.equal(erro, null);
  assert.equal(total, 5400);
  assert.deepEqual(pagamentos.map((p) => [p.rotulo, p.data, p.valor, p.efetivado]), [
    ['Entrada', '2026-12-16', 1000, true],
    ['Parcela 1/3', '2027-01-31', 1466.66, false],
    ['Parcela 2/3', '2027-02-28', 1466.66, false],
    ['Parcela 3/3', '2027-03-31', 1466.68, false],
  ]);
  assert.equal(pagamentos[1].sufixo, ' (1/3)');
});

test('entrada no futuro nunca nasce paga', () => {
  const { pagamentos } = montarPlano({ entrada: { valor: 500, data: '2027-01-10', conta: 'X', paga: true }, restante: { valor: 0 } }, hoje);
  assert.equal(pagamentos[0].efetivado, false);
});

test('cartão vira parcelas por fatura a partir da escolhida', () => {
  const { pagamentos, total } = montarPlano({ restante: { valor: 3000, forma: 'cartao', parcelas: 3, data: hoje, conta: 'Nubank Julia', fatura: '2027-01' } }, hoje);
  assert.equal(total, 3000);
  assert.deepEqual(pagamentos.map((p) => p.fatura), ['2027-01', '2027-02', '2027-03']);
  assert.ok(pagamentos.every((p) => p.fonte === 'credito' && !p.efetivado));
});

test('sem valor ou sem data dá erro', () => {
  assert.ok(montarPlano({ restante: { valor: 0 } }, hoje).erro);
  assert.ok(montarPlano({ restante: { valor: 10, forma: 'pix', data: '' } }, hoje).erro);
});

test('somarMesesData segura o fim do mês', () => {
  assert.equal(somarMesesData('2027-01-31', 1), '2027-02-28');
  assert.equal(somarMesesData('2026-12-15', 2), '2027-02-15');
});

test('pagamentos do item só pegam os lançamentos dele', () => {
  const ls = [
    { categoria: 'Casamento', detalhes: 'Casamento: Foto — entrada', data: '2026-12-16' },
    { categoria: 'Casamento', detalhes: 'Casamento: Foto (1/2)', data: '2027-01-16' },
    { categoria: 'Casamento', detalhes: 'Casamento: DJ', data: '2027-01-01' },
    { categoria: 'Lazer', detalhes: 'Casamento: Foto', data: '2027-01-01' },
  ];
  assert.equal(pagamentosDoItem(ls, 'Foto').length, 2);
});
