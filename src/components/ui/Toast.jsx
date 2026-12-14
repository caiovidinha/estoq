import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { BsCheckCircleFill, BsExclamationCircleFill } from 'react-icons/bs';

const Ctx = createContext({ avisar: () => {} });

export function ProvedorToast({ children }) {
  const [itens, setItens] = useState([]);
  const seq = useRef(0);

  const avisar = useCallback((texto, { tom = 'ok', acao } = {}) => {
    const id = ++seq.current;
    setItens((l) => [...l.slice(-2), { id, texto, tom, acao }]);
    setTimeout(() => setItens((l) => l.filter((i) => i.id !== id)), acao ? 6000 : 3500);
  }, []);

  const valor = useMemo(() => ({ avisar }), [avisar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {itens.map((i) => (
          <div key={i.id} className="pointer-events-auto flex max-w-md animate-subir items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
            {i.tom === 'erro'
              ? <BsExclamationCircleFill className="h-4 w-4 shrink-0 text-rose-400 dark:text-rose-600" />
              : <BsCheckCircleFill className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-600" />}
            <span className="flex-1">{i.texto}</span>
            {i.acao && (
              <button type="button" className="font-semibold text-marca-300 dark:text-marca-700" onClick={() => { i.acao.fn(); setItens((l) => l.filter((x) => x.id !== i.id)); }}>
                {i.acao.rotulo}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
