import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parearTransferencias, filtrarLancamentos } from '../src/lib/finance.js';

const l = (o) => ({ fonte: 'conta', categoria: 'Transferência', data: '2026-12-18', detalhes: 'Reserva', efetivado: true, ...o });

test('liga a saída e a entrada e mostra a transferência uma vez só', () => {
  const lista = parearTransferencias([
    l({ id: 'E:2', tipo: 'DESPESA', valor: -500, conta: 'Conta Nubank' }),
    l({ id: 'E:3', tipo: 'RECEITA', valor: 500, conta: 'Caixinha Pagamentos' }),
    { id: 'E:4', fonte: 'conta', tipo: 'DESPESA', categoria: 'Alimentação', valor: -30, conta: 'Conta Nubank', data: '2026-12-18' },
  ]);
  assert.deepEqual(lista[0].transferencia, { de: 'Conta Nubank', para: 'Caixinha Pagamentos', par: 'E:3', lado: 'saida' });
  assert.equal(lista[1].transferencia.par, 'E:2');
  assert.deepEqual(filtrarLancamentos(lista).map((x) => x.id), ['E:2', 'E:4']);
  // Filtrando pela caixinha, aparece a entrada
  assert.deepEqual(filtrarLancamentos(lista, { conta: 'Caixinha Pagamentos' }).map((x) => x.id), ['E:3']);
  // Filtro de tipo (receitas/despesas) não mostra transferências
  assert.deepEqual(filtrarLancamentos(lista, { tipo: 'DESPESA' }).map((x) => x.id), ['E:4']);
});

test('pontas com valores diferentes não se ligam', () => {
  const lista = parearTransferencias([
    l({ id: 'E:2', tipo: 'DESPESA', valor: -500, conta: 'A' }),
    l({ id: 'E:3', tipo: 'RECEITA', valor: 400, conta: 'B' }),
  ]);
  assert.equal(lista[0].transferencia, undefined);
});

test('a transferência gera saída e entrada', async () => {
  const { linhasDaTransferencia } = await import('../src/server/transferencias.js');
  const linhas = linhasDaTransferencia({ de: 'Conta Nubank', para: 'Caixinha Turbo', valor: 200, data: '2026-12-18', efetivado: true }, ['Conta Nubank', 'Caixinha Turbo']);
  assert.deepEqual(linhas.map((x) => [x[0], x[1], x[2], x[5], x[6], x[7]]), [
    ['DESPESA', 'Transferência', -200, 'Conta Nubank → Caixinha Turbo', 'Pago', 'Conta Nubank'],
    ['RECEITA', 'Transferência', 200, 'Conta Nubank → Caixinha Turbo', 'Recebido', 'Caixinha Turbo'],
  ]);
  assert.throws(() => linhasDaTransferencia({ de: 'A', para: 'A', valor: 1, data: '2026-12-18' }));
});
