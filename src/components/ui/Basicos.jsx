import { BsChevronLeft, BsChevronRight, BsExclamationTriangle, BsInfoCircle } from 'react-icons/bs';
import { nomeCompetencia, somarMeses } from '@/lib/format';

export function Cartao({ className = '', children, ...props }) {
  return <section className={`cartao ${className}`} {...props}>{children}</section>;
}

export function TituloSecao({ children, acao, className = '' }) {
  return (
    <div className={`mb-3 flex items-center justify-between gap-3 ${className}`}>
      <h2 className="text-base font-semibold">{children}</h2>
      {acao}
    </div>
  );
}

export function Esqueleto({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-lg bg-zinc-200/70 dark:bg-zinc-800 ${className}`} aria-hidden="true" />;
}

export function ListaEsqueleto({ linhas = 5 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Esqueleto className="h-10 w-10 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Esqueleto className="h-3.5 w-1/2" />
            <Esqueleto className="h-3 w-1/3" />
          </div>
          <Esqueleto className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export function Vazio({ icone: Icone, titulo, children, acao }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {Icone && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
          <Icone className="h-6 w-6" />
        </div>
      )}
      <p className="font-medium">{titulo}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">{children}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}

const TONS_AVISO = {
  info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-100',
  alerta: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100',
  erro: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-100',
};

export function Aviso({ tom = 'info', titulo, children, acao, className = '' }) {
  const Icone = tom === 'info' ? BsInfoCircle : BsExclamationTriangle;
  return (
    <div className={`flex gap-3 rounded-2xl border p-4 ${TONS_AVISO[tom]} ${className}`} role={tom === 'erro' ? 'alert' : 'status'}>
      <Icone className="mt-0.5 h-5 w-5 shrink-0 opacity-80" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={titulo ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
        {acao && <div className="mt-3">{acao}</div>}
      </div>
    </div>
  );
}

export function ErroCarga({ erro, tentar }) {
  return (
    <Aviso tom="erro" titulo="Não deu para carregar" acao={tentar && (
      <button type="button" onClick={tentar} className="text-sm font-semibold underline underline-offset-2">Tentar de novo</button>
    )}>
      {erro?.message || 'Verifique a conexão.'}
    </Aviso>
  );
}

export function BarraProgresso({ fracao, tom = 'marca', className = 'h-2' }) {
  const p = Math.max(0, Math.min(1, Number(fracao) || 0));
  const cor = {
    marca: 'bg-marca-500', verde: 'bg-emerald-500', ambar: 'bg-amber-500', vermelho: 'bg-rose-500',
  }[tom];
  return (
    <div className={`w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 ${className}`}>
      <div className={`h-full rounded-full ${cor} transition-[width] duration-500`} style={{ width: `${p * 100}%` }} />
    </div>
  );
}

/** Controle segmentado: opcoes = [{ valor, rotulo }] */
export function Alternador({ opcoes, valor, aoMudar, rotulo, tamanho = 'm', className = '' }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={`inline-flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800 ${className}`}>
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => aoMudar(o.valor)}
            className={`flex-1 whitespace-nowrap rounded-lg font-medium transition-colors ${tamanho === 'p' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} ${ativo
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}
          >
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}

export function Interruptor({ ligado, aoMudar, rotulo, descricao }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1">
      <span>
        <span className="block text-sm font-medium">{rotulo}</span>
        {descricao && <span className="block text-xs text-zinc-500 dark:text-zinc-400">{descricao}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        onClick={() => aoMudar(!ligado)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${ligado ? 'bg-marca-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}
      >
        <span aria-hidden="true" className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${ligado ? 'translate-x-5' : 'translate-x-0'}`} />
      </button>
    </label>
  );
}

/** ‹ Dezembro 2026 › */
export function SeletorMes({ competencia, aoMudar, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <button type="button" onClick={() => aoMudar(somarMeses(competencia, -1))} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Mês anterior">
        <BsChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] text-center text-sm font-semibold capitalize">{nomeCompetencia(competencia)}</span>
      <button type="button" onClick={() => aoMudar(somarMeses(competencia, 1))} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Próximo mês">
        <BsChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Selo({ children, tom = 'neutro', className = '' }) {
  const cor = {
    neutro: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
    marca: 'bg-marca-100 text-marca-700 dark:bg-marca-950 dark:text-marca-300',
    verde: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    ambar: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    vermelho: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  }[tom];
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cor} ${className}`}>{children}</span>;
}

export function Rotulo({ htmlFor, children, dica }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between text-sm font-medium text-zinc-700 dark:text-zinc-300">
      {children}
      {dica && <span className="text-xs font-normal text-zinc-400">{dica}</span>}
    </label>
  );
}
