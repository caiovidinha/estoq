import { useEffect, useRef, useState } from 'react';
import { BsArrowClockwise } from 'react-icons/bs';
import { mutate } from 'swr';

const LIMITE = 72; // px puxados para disparar

/** Puxar a tela para baixo (no topo) recarrega todos os dados, como num app nativo. */
export default function PuxarParaAtualizar() {
  const [distancia, setDistancia] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const inicio = useRef(null);
  const dist = useRef(0);

  useEffect(() => {
    const ocupado = () => document.body.style.overflow === 'hidden'; // painel aberto
    const onStart = (e) => {
      if (window.scrollY > 0 || ocupado() || atualizando) return;
      inicio.current = e.touches[0].clientY;
    };
    const onMove = (e) => {
      if (inicio.current == null) return;
      const d = e.touches[0].clientY - inicio.current;
      if (d <= 0 || window.scrollY > 0) {
        dist.current = 0;
        setDistancia(0);
        return;
      }
      if (e.cancelable) e.preventDefault();
      dist.current = Math.min(120, d * 0.5);
      setDistancia(dist.current);
    };
    const onEnd = async () => {
      if (inicio.current == null) return;
      inicio.current = null;
      if (dist.current >= LIMITE * 0.7) {
        setAtualizando(true);
        setDistancia(LIMITE * 0.7);
        try {
          await fetch('/api/atualizar', { method: 'POST' }).catch(() => {});
          await mutate(() => true);
        } finally {
          setAtualizando(false);
        }
      }
      dist.current = 0;
      setDistancia(0);
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [atualizando]);

  if (!distancia && !atualizando) return null;
  const pronto = distancia >= LIMITE * 0.7;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center lg:hidden"
      style={{ transform: `translateY(${Math.max(8, distancia)}px)`, paddingTop: 'env(safe-area-inset-top)' }}
      role="status" aria-live="polite">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-lg dark:bg-zinc-800 ${pronto ? 'text-marca-600 dark:text-marca-400' : 'text-zinc-400'}`}>
        <BsArrowClockwise className={`h-5 w-5 ${atualizando ? 'animate-spin' : ''}`} style={atualizando ? undefined : { transform: `rotate(${distancia * 3}deg)` }} />
        <span className="sr-only">{atualizando ? 'Atualizando' : 'Solte para atualizar'}</span>
      </span>
    </div>
  );
}
