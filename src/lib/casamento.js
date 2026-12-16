// Plano de pagamento de um item do casamento (função pura, usada no app e na API).
import { somarMeses, diasNoMes, partesISO, isoDe } from './format.js';

export const FORMAS = { pix: 'Pix/débito', cartao: 'Cartão' };

const centavos = (v) => Math.round((Number(v) || 0) * 100);

/** Mesma data N meses depois (31/01 + 1 mês = 28/02). */
export function somarMesesData(iso, n) {
  const { ano, mes, dia } = partesISO(iso);
  const [a, m] = somarMeses(`${ano}-${String(mes).padStart(2, '0')}`, n).split('-').map(Number);
  return isoDe(a, m, Math.min(dia, diasNoMes(a, m)));
}

/** Divide em parcelas com os centavos certos (a última absorve a diferença). */
function dividir(total, n) {
  const c = centavos(total);
  const base = Math.floor(c / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? c - base * (n - 1) : base) / 100);
}

/**
 * Monta os pagamentos de um plano.
 *  entrada:  { valor, data, conta, paga }            (opcional)
 *  restante: { valor, forma: 'pix'|'cartao', parcelas, data, conta, fatura, primeiraPaga }
 * Pix parcelado vira um pagamento agendado por mês na conta; cartão vira uma compra parcelada.
 * Devolve { pagamentos, total, erro }.
 */
export function montarPlano({ entrada, restante }, hoje) {
  const pagamentos = [];
  const temEntrada = entrada && centavos(entrada.valor) > 0;
  if (temEntrada) {
    if (!entrada.data) return { pagamentos: [], total: 0, erro: 'Escolha a data da entrada' };
    pagamentos.push({
      rotulo: 'Entrada', sufixo: ' — entrada', valor: centavos(entrada.valor) / 100, data: entrada.data,
      fonte: 'conta', conta: entrada.conta, efetivado: Boolean(entrada.paga) && entrada.data <= hoje, parcelas: 1,
    });
  }
  const valorRest = centavos(restante?.valor) / 100;
  if (valorRest > 0) {
    const n = Math.max(1, Math.min(restante.forma === 'cartao' ? 12 : 24, parseInt(restante.parcelas, 10) || 1));
    if (!restante.data) return { pagamentos: [], total: 0, erro: 'Escolha a data do pagamento' };
    if (restante.forma === 'cartao') {
      // Uma compra parcelada: a API cria as n parcelas, uma por fatura
      const fatura = restante.fatura || restante.data.slice(0, 7);
      dividir(valorRest, n).forEach((v, i) => pagamentos.push({
        rotulo: n > 1 ? `Cartão ${i + 1}/${n}` : 'Cartão', valor: v, data: restante.data,
        fatura: somarMeses(fatura, i), fonte: 'credito', conta: restante.conta, efetivado: false, grupo: 'cartao',
      }));
    } else {
      dividir(valorRest, n).forEach((v, i) => {
        const data = somarMesesData(restante.data, i);
        pagamentos.push({
          rotulo: n > 1 ? `Parcela ${i + 1}/${n}` : (temEntrada ? 'Restante' : 'Pagamento'),
          sufixo: n > 1 ? ` (${i + 1}/${n})` : '', valor: v, data, fonte: 'conta', conta: restante.conta,
          efetivado: i === 0 && Boolean(restante.primeiraPaga) && data <= hoje, parcelas: 1,
        });
      });
    }
  }
  const total = pagamentos.reduce((s, p) => s + centavos(p.valor), 0) / 100;
  if (!pagamentos.length) return { pagamentos, total, erro: 'Informe um valor' };
  return { pagamentos, total, erro: null };
}

/** Pagamentos já lançados de um item ("Casamento: <item>…" na categoria Casamento). */
export function pagamentosDoItem(lancamentos, item) {
  const prefixo = `casamento: ${item}`.toLowerCase();
  return lancamentos
    .filter((l) => String(l.categoria || '').toLowerCase() === 'casamento'
      && String(l.detalhes || '').toLowerCase().startsWith(prefixo))
    .sort((a, b) => (a.data || '').localeCompare(b.data || ''));
}
