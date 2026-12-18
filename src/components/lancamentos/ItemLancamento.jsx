import { BsCheckLg, BsArrowLeftRight } from 'react-icons/bs';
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

export function CirculoCategoria({ categoria, tipo, transferencia, className = 'h-9 w-9 sm:h-10 sm:w-10' }) {
  const { icones } = useConfig();
  if (transferencia) {
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400 ${className}`}>
        <BsArrowLeftRight className="h-[18px] w-[18px]" />
      </span>
    );
  }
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
 * No celular o título ganha a largura toda: valor à direita, etiqueta de situação na linha de baixo.
 */
export default function ItemLancamento({ l, aoAbrir, aoEfetivar, mostrarData = true, hoje }) {
  const selo = situacaoSelo(l, hoje);
  const t = l.transferencia;
  const rota = t ? `${t.de} → ${t.para}` : '';
  const titulo = t ? (l.detalhes && l.detalhes !== rota ? l.detalhes : `Para ${t.para}`) : l.detalhes || l.categoria;
  const sub = t ? rota : [l.detalhes ? l.categoria : null, l.fonte === 'vr' ? 'VR' : l.conta].filter(Boolean).join(' · ');
  const podeEfetivar = aoEfetivar && !l.efetivado && l.fonte !== 'credito';
  return (
    <li className="flex items-center gap-2 rounded-xl px-1.5 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 sm:gap-3 sm:px-2">
      <button type="button" onClick={() => aoAbrir?.(l)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3">
        <CirculoCategoria categoria={l.categoria} tipo={l.tipo} transferencia={Boolean(t)} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{titulo}</span>
            <Valor valor={t ? Math.abs(l.valor) : l.valor} cor={t ? 'neutro' : l.valor > 0 ? 'auto' : 'neutro'} className="shrink-0 text-sm font-semibold" />
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="min-w-0 flex-1 truncate">
              {mostrarData && <>{dataRelativa(l.data, hoje)}{sub && ' · '}</>}
              {sub}
            </span>
            {selo && <Selo tom={selo.tom} className="shrink-0">{selo.texto}</Selo>}
          </span>
        </span>
      </button>
      {podeEfetivar && (
        <button
          type="button"
          onClick={() => aoEfetivar(l)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-500 active:bg-emerald-50 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 dark:border-zinc-700 dark:hover:bg-emerald-950/50"
          aria-label={l.tipo === 'RECEITA' ? `Marcar ${titulo} como recebido` : `Marcar ${titulo} como pago`}
          title={l.tipo === 'RECEITA' ? 'Recebido' : 'Pago'}
        >
          <BsCheckLg className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
