import { BsCheckLg } from 'react-icons/bs';
import IconeCategoria from '@/components/ui/IconeCategoria';
import Valor from '@/components/ui/Valor';
import { Selo } from '@/components/ui/Basicos';
import { dataRelativa, hojeISO } from '@/lib/format';
import { useConfig } from '@/hooks/useConfig';

export const NOME_FONTE = { conta: 'Conta', credito: 'Crédito', vr: 'VR' };

export function situacaoSelo(l, hoje = hojeISO()) {
  if (l.efetivado) return null;
  if (l.fonte === 'credito') return { texto: 'Na fatura', tom: 'neutro' };
  if (l.data && l.data < hoje) return { texto: 'Atrasado', tom: 'vermelho' };
  return { texto: l.tipo === 'RECEITA' ? 'A receber' : 'A pagar', tom: 'ambar' };
}

export function CirculoCategoria({ categoria, tipo, className = 'h-10 w-10' }) {
  const { icones } = useConfig();
  const tom = tipo === 'RECEITA'
    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
    : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300';
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${tom} ${className}`}>
      <IconeCategoria nome={icones[categoria]} className="h-[18px] w-[18px]" />
    </span>
  );
}

/**
 * Uma linha de lançamento. `aoAbrir` abre o detalhe; `aoEfetivar` mostra o botão rápido de pago/recebido.
 */
export default function ItemLancamento({ l, aoAbrir, aoEfetivar, mostrarData = true, hoje }) {
  const selo = situacaoSelo(l, hoje);
  const titulo = l.detalhes || l.categoria;
  const sub = [l.detalhes ? l.categoria : null, l.fonte === 'vr' ? 'VR' : l.conta].filter(Boolean).join(' · ');
  return (
    <li className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
      <button type="button" onClick={() => aoAbrir?.(l)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CirculoCategoria categoria={l.categoria} tipo={l.tipo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{titulo}</span>
          <span className="flex items-center gap-1.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
            {mostrarData && <span className="shrink-0">{dataRelativa(l.data, hoje)}</span>}
            {mostrarData && sub && <span aria-hidden="true">·</span>}
            <span className="truncate">{sub}</span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <Valor valor={l.valor} cor={l.valor > 0 ? 'auto' : 'neutro'} className="text-sm font-semibold" />
          {selo && <Selo tom={selo.tom}>{selo.texto}</Selo>}
        </span>
      </button>
      {aoEfetivar && !l.efetivado && l.fonte !== 'credito' && (
        <button
          type="button"
          onClick={() => aoEfetivar(l)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-500 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 dark:border-zinc-700 dark:hover:bg-emerald-950/50"
          aria-label={l.tipo === 'RECEITA' ? `Marcar ${titulo} como recebido` : `Marcar ${titulo} como pago`}
          title={l.tipo === 'RECEITA' ? 'Recebido' : 'Pago'}
        >
          <BsCheckLg className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
