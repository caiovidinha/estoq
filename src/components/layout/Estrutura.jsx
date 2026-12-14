import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import { BsPlusLg, BsThreeDots } from 'react-icons/bs';
import { NAVEGACAO, ABAS_CELULAR, ativo } from './navegacao';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import Folha from '@/components/ui/Folha';
import Logo from './Logo';
import PuxarParaAtualizar from './PuxarParaAtualizar';
import { useConfig } from '@/hooks/useConfig';

function ItemLateral({ item, pathname }) {
  const on = ativo(item.href, pathname);
  const Icone = on && item.iconeAtivo ? item.iconeAtivo : item.icone;
  return (
    <Link
      href={item.href}
      aria-current={on ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${on
        ? 'bg-marca-50 text-marca-700 dark:bg-marca-950/60 dark:text-marca-300'
        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'}`}
    >
      <Icone className="h-[18px] w-[18px]" aria-hidden="true" />
      {item.rotulo}
    </Link>
  );
}

function AbaInferior({ item, pathname }) {
  const on = ativo(item.href, pathname);
  const Icone = on && item.iconeAtivo ? item.iconeAtivo : item.icone;
  return (
    <Link href={item.href} aria-current={on ? 'page' : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium ${on ? 'text-marca-600 dark:text-marca-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
      <Icone className="h-[22px] w-[22px]" aria-hidden="true" />
      {item.curto || item.rotulo}
    </Link>
  );
}

/**
 * Estrutura de todas as páginas: menu lateral no computador, barra inferior no celular.
 * `titulo` aparece no topo; `acoes` ficam à direita do título.
 */
export default function Estrutura({ titulo, subtitulo, acoes, children, largura = 'max-w-5xl' }) {
  const { pathname } = useRouter();
  const { abrirNovo } = useLancamentos();
  const [mais, setMais] = useState(false);
  const { modoTeste } = useConfig();
  // Dados vêm só do navegador: o conteúdo é montado no cliente para evitar diferenças de hidratação
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const abas = NAVEGACAO.filter((n) => ABAS_CELULAR.includes(n.href));
  const outras = NAVEGACAO.filter((n) => !ABAS_CELULAR.includes(n.href));
  const maisAtivo = outras.some((n) => ativo(n.href, pathname));

  return (
    <>
      <PuxarParaAtualizar />
      <Head><title>{titulo ? `${titulo} · Cashflow` : 'Cashflow'}</title></Head>

      {/* Menu lateral (computador) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-zinc-200 bg-white px-4 py-5 dark:border-zinc-800 dark:bg-zinc-900 lg:flex">
        <Link href="/" className="mb-6 px-2"><Logo /></Link>
        <button type="button" onClick={() => abrirNovo()}
          className="mb-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-marca-600 text-sm font-semibold text-white shadow-sm hover:bg-marca-700">
          <BsPlusLg className="h-4 w-4" /> Novo lançamento
        </button>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Principal">
          {NAVEGACAO.map((n) => <ItemLateral key={n.href} item={n} pathname={pathname} />)}
        </nav>
        <p className="px-3 text-xs text-zinc-400">Atalho: tecla <kbd className="rounded border border-zinc-300 px-1 dark:border-zinc-700">N</kbd> para lançar</p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-zinc-50/85 backdrop-blur-md dark:border-zinc-800/70 dark:bg-zinc-950/85" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className={`mx-auto flex min-h-[3.5rem] ${largura} items-center gap-3 px-4 md:px-6`}>
            <Link href="/" className="lg:hidden" aria-label="Início"><Logo so /></Link>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold leading-tight">{titulo}</h1>
              {montado && subtitulo && <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{subtitulo}</p>}
            </div>
            {montado && acoes && <div className="flex items-center gap-1">{acoes}</div>}
          </div>
        </header>

        {montado && modoTeste && (
          <div role="alert" className="bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
            Modo de teste: nada do que você fizer aqui é gravado na planilha (SHEETS_DRY_RUN=1).
          </div>
        )}
        <main className={`mx-auto ${largura} px-4 pb-28 pt-4 md:px-6 md:pt-6 lg:pb-12`}>{montado ? children : null}</main>
      </div>

      {/* Barra inferior (celular) */}
      <nav className="pb-seguro fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95 lg:hidden" aria-label="Principal">
        <div className="mx-auto flex max-w-md items-end px-2 pt-1">
          <AbaInferior item={abas[0]} pathname={pathname} />
          <AbaInferior item={abas[1]} pathname={pathname} />
          <div className="flex flex-1 justify-center">
            <button type="button" onClick={() => abrirNovo()} aria-label="Novo lançamento"
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-marca-600 text-white shadow-lg shadow-marca-600/30 active:scale-95">
              <BsPlusLg className="h-6 w-6" />
            </button>
          </div>
          <AbaInferior item={abas[2]} pathname={pathname} />
          <button type="button" onClick={() => setMais(true)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] font-medium ${maisAtivo ? 'text-marca-600 dark:text-marca-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
            <BsThreeDots className="h-[22px] w-[22px]" aria-hidden="true" />
            Mais
          </button>
        </div>
      </nav>

      <Folha aberta={mais} aoFechar={() => setMais(false)} titulo="Menu">
        <div className="grid grid-cols-3 gap-2 pb-2">
          {outras.map((n) => {
            const Icone = n.icone;
            const on = ativo(n.href, pathname);
            return (
              <Link key={n.href} href={n.href} onClick={() => setMais(false)}
                className={`flex flex-col items-center gap-2 rounded-2xl p-3 text-center text-xs font-medium ${on ? 'bg-marca-50 text-marca-700 dark:bg-marca-950/60 dark:text-marca-300' : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'}`}>
                <Icone className="h-6 w-6" aria-hidden="true" />
                {n.rotulo}
              </Link>
            );
          })}
        </div>
      </Folha>
    </>
  );
}
