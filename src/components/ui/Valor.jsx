import { brl } from '@/lib/format';

/** Mostra um valor em reais. `cor`: auto (verde/vermelho pelo sinal), neutro ou sinal só no texto. */
export default function Valor({ valor, cor = 'auto', sinal = false, compacto = false, className = '' }) {
  const n = Number(valor) || 0;
  const tom = cor === 'auto'
    ? n > 0 ? 'text-emerald-600 dark:text-emerald-400' : n < 0 ? 'text-rose-600 dark:text-rose-400' : ''
    : '';
  return <span className={`num whitespace-nowrap ${tom} ${className}`}>{brl(n, { sinal, compacto })}</span>;
}
