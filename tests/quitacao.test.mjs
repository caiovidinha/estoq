import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taxaImplicita, valorPresente, simular, planoDeQuitacao } from '../src/lib/quitacao.js';

test('taxa implícita reproduz o valor de quitação', () => {
  const r = taxaImplicita(1029.01, 32, 26268.39);
  assert.ok(r > 0.01 && r < 0.03);
  assert.ok(Math.abs(valorPresente(1029.01, 32, r) - 26268.39) < 0.01);
  assert.equal(taxaImplicita(500, 13, 6500), 0); // sem juros
});

test('sem extra, dívida sem juros acaba no número de parcelas', () => {
  const s = simular([{ id: 'a', nome: 'iPhone', saldo: 6500, parcela: 500, taxa: 0 }], { extraMensal: 0, rolar: false });
  assert.equal(s.meses, 13);
  assert.equal(s.totalPago, 6500);
  assert.equal(s.jurosPagos, 0);
});

test('com juros, o total pago sem plano bate com as parcelas', () => {
  const taxa = taxaImplicita(2203.27, 36, 39983.41);
  const s = simular([{ id: 'i', nome: 'Inter', saldo: 39983.41, parcela: 2203.27, taxa }], { rolar: false });
  assert.equal(s.meses, 36);
  assert.ok(Math.abs(s.totalPago - 2203.27 * 36) < 1);
});

test('extra mensal antecipa e economiza; avalanche ataca a maior taxa', () => {
  const dividas = [
    { id: 'i', nome: 'Inter', saldo: 39983.41, parcela: 2203.27, taxa: taxaImplicita(2203.27, 36, 39983.41) },
    { id: 'n', nome: 'Nubank', saldo: 26268.39, parcela: 1029.01, taxa: taxaImplicita(1029.01, 32, 26268.39) },
    { id: 'p', nome: 'iPhone', saldo: 6500, parcela: 500, taxa: 0 },
  ];
  const p = planoDeQuitacao(dividas, { extraMensal: 3000, estrategia: 'avalanche' });
  assert.ok(p.comPlano.meses < p.semPlano.meses);
  assert.ok(p.economia > 0);
  assert.equal(p.comPlano.antecipacoes[0].id, dividas.sort((a, b) => b.taxa - a.taxa)[0].id);
  const neve = planoDeQuitacao(dividas, { extraMensal: 3000, estrategia: 'bolaDeNeve' });
  assert.equal(neve.comPlano.antecipacoes[0].id, 'p');
  assert.ok(neve.economia <= p.economia + 0.01);
});

test('aporte inicial entra no mês 0 e reduz o prazo', () => {
  const d = [{ id: 'i', nome: 'Inter', saldo: 39983.41, parcela: 2203.27, taxa: taxaImplicita(2203.27, 36, 39983.41) }];
  const sem = simular(d, { extraMensal: 0 });
  const com = simular(d, { extraMensal: 0, aporteInicial: 20000 });
  assert.equal(com.antecipacoes[0].mes, 0);
  assert.equal(com.serie[0].saldo, 19983.41);
  assert.ok(com.meses < sem.meses);
});

test('casamento primeiro: nada é antecipado antes do mês escolhido', () => {
  const d = [{ id: 'i', nome: 'Inter', saldo: 39983.41, parcela: 2203.27, taxa: taxaImplicita(2203.27, 36, 39983.41) }];
  const s = simular(d, { extraMensal: 2000, inicioExtra: 6 });
  assert.ok(s.antecipacoes.length > 0);
  assert.equal(Math.min(...s.antecipacoes.map((a) => a.mes)), 6);
});
