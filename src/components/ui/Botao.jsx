import { forwardRef } from 'react';

const VARIANTES = {
  primario: 'bg-marca-600 text-white hover:bg-marca-700 active:bg-marca-800 disabled:bg-marca-300 dark:disabled:bg-marca-900',
  secundario: 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200 active:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700',
  contorno: 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
  fantasma: 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800',
  perigo: 'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800',
  sucesso: 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800',
};
const TAMANHOS = {
  p: 'h-8 px-3 text-sm gap-1.5 rounded-lg',
  m: 'h-10 px-4 text-sm gap-2 rounded-xl',
  g: 'h-12 px-5 text-base gap-2 rounded-xl',
  icone: 'h-10 w-10 rounded-xl',
  iconeP: 'h-8 w-8 rounded-lg',
};

const Botao = forwardRef(function Botao(
  { variante = 'primario', tamanho = 'm', carregando = false, className = '', children, disabled, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || carregando}
      className={`inline-flex shrink-0 select-none items-center justify-center font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTES[variante]} ${TAMANHOS[tamanho]} ${className}`}
      {...props}
    >
      {carregando && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
      )}
      {children}
    </button>
  );
});

export default Botao;
