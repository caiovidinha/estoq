import { useEffect, useMemo, useRef, useState } from 'react';
import { brl } from '@/lib/format';

/** Largura real do contêiner, para o SVG desenhar em pixels (texto sempre legível). */
function useLargura(ref, inicial = 640) {
  const [w, setW] = useState(inicial);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

const fmtEixo = (v) => brl(v, { compacto: true }).replace(',00', '');

function escala(min, max, altura, pad = 8) {
  const lo = Math.min(min, 0);
  const hi = Math.max(max, 0);
  const span = hi - lo || 1;
  return (v) => pad + (1 - (v - lo) / span) * (altura - pad * 2);
}

/** Valores "bonitos" para as linhas de grade do eixo Y. */
function marcas(min, max, n = 4) {
  const lo = Math.min(min, 0);
  const hi = Math.max(max, 0);
  const bruto = (hi - lo) / n || 1;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) || bruto;
  const out = [];
  for (let v = Math.ceil(lo / passo) * passo; v <= hi + 1e-9; v += passo) out.push(Math.round(v * 100) / 100);
  return out;
}

/**
 * Linha única com cruz de leitura. pontos = [{ x: rótulo, y: número, destaque?: bool }]
 * `corte` marca onde começa a projeção (trecho tracejado).
 */
export function GraficoLinha({ pontos, altura = 220, rotuloX = (p) => p.x, rotuloY = 'Saldo', corte = null, descricao }) {
  const caixa = useRef(null);
  const moldura = useRef(null);
  const [hover, setHover] = useState(null);
  const largura = useLargura(moldura);
  const margemE = 56;
  const ys = pontos.map((p) => p.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const y = escala(min, max, altura);
  const x = (i) => margemE + (i / Math.max(1, pontos.length - 1)) * (largura - margemE - 8);
  const ticks = marcas(min, max);

  const caminho = (de, ate) => pontos.slice(de, ate + 1)
    .map((p, i) => `${i ? 'L' : 'M'}${x(de + i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const iCorte = corte != null ? Math.max(0, Math.min(pontos.length - 1, corte)) : pontos.length - 1;

  function mover(e) {
    const r = caixa.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * largura;
    const i = Math.round(((px - margemE) / (largura - margemE - 8)) * (pontos.length - 1));
    setHover(Math.max(0, Math.min(pontos.length - 1, i)));
  }

  const h = hover != null ? pontos[hover] : null;
  return (
    <figure ref={moldura} className="relative">
      <svg
        ref={caixa}
        viewBox={`0 0 ${largura} ${altura}`}
        className="h-auto w-full touch-pan-y select-none"
        role="img"
        aria-label={descricao}
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margemE} x2={largura - 8} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-zinc-400 dark:stroke-zinc-500' : 'stroke-zinc-200 dark:stroke-zinc-800'} strokeWidth="1" />
            <text x={margemE - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] dark:fill-zinc-400">{fmtEixo(t)}</text>
          </g>
        ))}
        <path d={caminho(0, iCorte)} fill="none" className="stroke-marca-600 dark:stroke-marca-400" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {iCorte < pontos.length - 1 && (
          <path d={caminho(iCorte, pontos.length - 1)} fill="none" className="stroke-marca-600 dark:stroke-marca-400" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        )}
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1="4" y2={altura - 4} className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(h.y)} r="5" className="fill-marca-600 stroke-white dark:fill-marca-400 dark:stroke-zinc-900" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: `${(x(hover) / largura) * 100}%`, transform: `translateX(${hover > pontos.length / 2 ? '-105%' : '5%'})` }}
        >
          <p className="num text-sm font-semibold">{brl(h.y)}</p>
          <p className="text-zinc-500 dark:text-zinc-400">{rotuloY} · {rotuloX(h)}{corte != null && hover > corte ? ' (projeção)' : ''}</p>
        </div>
      )}
    </figure>
  );
}

/** Barras horizontais de magnitude (uma cor só). itens = [{ rotulo, valor, extra? }] */
export function BarrasHorizontais({ itens, aoClicar, formato = brl, max: maxDado }) {
  const max = maxDado || Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className="space-y-2.5">
      {itens.map((i) => {
        const conteudo = (
          <>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{i.rotulo}</span>
              <span className="num shrink-0 text-zinc-700 dark:text-zinc-300">{formato(i.valor)}{i.extra && <span className="ml-2 text-xs text-zinc-500">{i.extra}</span>}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-marca-500 dark:bg-marca-400" style={{ width: `${Math.max(1.5, (i.valor / max) * 100)}%` }} />
            </div>
          </>
        );
        return (
          <li key={i.rotulo}>
            {aoClicar
              ? <button type="button" className="block w-full rounded-lg text-left hover:opacity-80" onClick={() => aoClicar(i)}>{conteudo}</button>
              : conteudo}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Colunas por período com sinal (azul positivo, vermelho negativo) e tooltip por coluna.
 * itens = [{ rotulo, valor, detalhe? }]
 */
export function Colunas({ itens, altura = 180, descricao, aoClicar, selecionado }) {
  const moldura = useRef(null);
  const [hover, setHover] = useState(null);
  const ys = itens.map((i) => i.valor);
  const min = Math.min(...ys, 0);
  const max = Math.max(...ys, 0);
  const y = useMemo(() => escala(min, max, altura - 20, 6), [min, max, altura]);
  const largura = useLargura(moldura);
  const margemE = 56;
  const passo = (largura - margemE) / itens.length;
  const lb = Math.min(36, passo * 0.62);
  const cadaRotulo = Math.max(1, Math.ceil(26 / passo)); // evita rótulos sobrepostos
  const ticks = marcas(min, max, 3);
  const h = hover != null ? itens[hover] : null;

  return (
    <figure ref={moldura} className="relative">
      <svg viewBox={`0 0 ${largura} ${altura}`} className="h-auto w-full select-none" role="img" aria-label={descricao} onPointerLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={margemE} x2={largura} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-zinc-400 dark:stroke-zinc-500' : 'stroke-zinc-200 dark:stroke-zinc-800'} />
            <text x={margemE - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[11px] dark:fill-zinc-400">{fmtEixo(t)}</text>
          </g>
        ))}
        {itens.map((it, i) => {
          const cx = margemE + passo * i + passo / 2;
          const topo = Math.min(y(it.valor), y(0));
          const alt = Math.max(1, Math.abs(y(it.valor) - y(0)));
          const pos = it.valor >= 0;
          const ativo = selecionado == null || selecionado === i;
          return (
            <g key={it.rotulo}
              onPointerEnter={() => setHover(i)}
              onClick={() => aoClicar?.(it, i)}
              className={aoClicar ? 'cursor-pointer' : ''}>
              <rect x={cx - passo / 2} y="0" width={passo} height={altura} fill="transparent" />
              <rect x={cx - lb / 2} y={topo} width={lb} height={alt} rx="4"
                className={`${pos ? 'fill-sky-600 dark:fill-sky-400' : 'fill-rose-500 dark:fill-rose-400'} ${ativo ? '' : 'opacity-30'} ${hover === i ? 'opacity-80' : ''}`} />
              {i % cadaRotulo === 0 && <text x={cx} y={altura - 4} textAnchor="middle" className={`text-[11px] ${selecionado === i ? 'fill-zinc-900 font-semibold dark:fill-zinc-100' : 'fill-zinc-500 dark:fill-zinc-400'}`}>{it.rotulo}</text>}
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          style={{ left: `${((margemE + passo * hover + passo / 2) / largura) * 100}%`, transform: `translateX(${hover > itens.length / 2 ? '-105%' : '5%'})` }}>
          <p className="num text-sm font-semibold">{brl(h.valor)}</p>
          <p className="text-zinc-500 dark:text-zinc-400">{h.detalhe || h.rotulo}</p>
        </div>
      )}
    </figure>
  );
}
