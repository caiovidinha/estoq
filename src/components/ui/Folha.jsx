import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BsX } from 'react-icons/bs';

/**
 * Painel que sobe de baixo no celular e vira diálogo centralizado no computador.
 */
export default function Folha({ aberta, aoFechar, titulo, children, rodape, largura = 'max-w-lg' }) {
  const painel = useRef(null);
  const anterior = useRef(null);

  useEffect(() => {
    if (!aberta) return undefined;
    anterior.current = document.activeElement;
    const onKey = (e) => { if (e.key === 'Escape') aoFechar?.(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const foco = painel.current?.querySelector('[data-autofoco]') || painel.current;
      foco?.focus({ preventScroll: true });
    }, 30);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      anterior.current?.focus?.({ preventScroll: true });
    };
  }, [aberta, aoFechar]);

  if (!aberta || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="absolute inset-0 animate-aparecer bg-zinc-950/40 backdrop-blur-[2px]" onClick={aoFechar} aria-hidden="true" />
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-label={typeof titulo === 'string' ? titulo : undefined}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full ${largura} animate-subir flex-col rounded-t-3xl bg-white shadow-folha outline-none dark:bg-zinc-900 md:rounded-3xl`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 md:hidden" aria-hidden="true" />
        {titulo && (
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-3 md:pt-5">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            <button
              type="button"
              onClick={aoFechar}
              className="-mr-2 rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Fechar"
            >
              <BsX className="h-6 w-6" />
            </button>
          </div>
        )}
        <div className="rolagem-fina flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {rodape && <div className="pb-seguro border-t border-zinc-100 px-5 pt-3 dark:border-zinc-800">{rodape}</div>}
      </div>
    </div>,
    document.body,
  );
}
