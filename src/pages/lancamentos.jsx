import { useRouter } from 'next/router';
import { useEffect, useMemo, useState } from 'react';
import { BsSearch, BsListUl, BsXCircleFill } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, Alternador, SeletorMes, ListaEsqueleto, Vazio, ErroCarga,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useConfig } from '@/hooks/useConfig';
import { useApi, qs } from '@/lib/cliente';
import { competenciaAtual, dataRelativa, hojeISO } from '@/lib/format';

const FONTES = [
  { valor: 'todas', rotulo: 'Tudo' },
  { valor: 'conta', rotulo: 'Conta' },
  { valor: 'credito', rotulo: 'Crédito' },
  { valor: 'vr', rotulo: 'VR' },
];
const SITUACOES = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'efetivado', rotulo: 'Pagos' },
  { valor: 'pendente', rotulo: 'Pendentes' },
];
const PAGINA = 80;

function useDebounce(valor, ms = 300) {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}

export default function Lancamentos() {
  const router = useRouter();
  const q = router.query;
  const { abrirDetalhe, efetivar } = useLancamentos();
  const { categorias } = useConfig();

  const fonte = q.fonte || 'todas';
  const situacao = q.situacao || '';
  const todosMeses = q.mes === 'todos';
  const competencia = !todosMeses && /^\d{4}-\d{2}$/.test(q.mes || '') ? q.mes : competenciaAtual();
  const categoria = q.categoria || '';
  const [texto, setTexto] = useState('');
  const busca = useDebounce(texto);
  const [limite, setLimite] = useState(PAGINA);

  useEffect(() => { if (router.isReady && q.busca) setTexto(String(q.busca)); }, [router.isReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setLimite(PAGINA), [fonte, situacao, competencia, categoria, busca, todosMeses]);

  const mudar = (campo, valor) => router.replace({ query: { ...q, [campo]: valor || undefined } }, undefined, { shallow: true, scroll: false });

  const url = router.isReady ? `/api/lancamentos${qs({
    fonte: fonte === 'todas' ? '' : fonte,
    situacao,
    competencia: todosMeses || busca ? '' : competencia,
    categoria,
    busca,
    limite,
  })}` : null;
  const { data, error, isLoading, mutate } = useApi(url);
  const hoje = hojeISO();

  const grupos = useMemo(() => {
    const g = [];
    (data?.itens || []).forEach((l) => {
      const ultimo = g[g.length - 1];
      if (ultimo && ultimo.data === l.data) ultimo.itens.push(l);
      else g.push({ data: l.data, itens: [l] });
    });
    return g;
  }, [data]);

  return (
    <Estrutura titulo="Lançamentos" subtitulo={data ? `${data.total} ${data.total === 1 ? 'lançamento' : 'lançamentos'}` : ' '}>
      <div className="mb-4 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <BsSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar em todos os meses: descrição, categoria, conta…"
              className="campo pl-9" aria-label="Buscar lançamentos" />
            {texto && (
              <button type="button" onClick={() => setTexto('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400" aria-label="Limpar busca">
                <BsXCircleFill className="h-4 w-4" />
              </button>
            )}
          </div>
          {!busca && (
            <div className="flex items-center justify-between gap-2">
              {todosMeses
                ? <Botao variante="contorno" tamanho="p" onClick={() => mudar('mes', '')}>Filtrar por mês</Botao>
                : <SeletorMes competencia={competencia} aoMudar={(c) => mudar('mes', c)} />}
              {!todosMeses && <Botao variante="fantasma" tamanho="p" onClick={() => mudar('mes', 'todos')}>Todos os meses</Botao>}
            </div>
          )}
        </div>
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
          <Alternador className="shrink-0" rotulo="Origem" opcoes={FONTES} valor={fonte} aoMudar={(v) => mudar('fonte', v === 'todas' ? '' : v)} />
          <Alternador className="shrink-0" rotulo="Situação" opcoes={SITUACOES} valor={situacao} aoMudar={(v) => mudar('situacao', v)} />
          <select value={categoria} onChange={(e) => mudar('categoria', e.target.value)} className="campo h-9 w-auto shrink-0 py-1 text-sm" aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {categorias.map((c) => <option key={c.nome} value={c.nome}>{c.nome}</option>)}
          </select>
        </div>
      </div>

      {data && data.total > 0 && (
        <Cartao className="mb-4 grid grid-cols-3 divide-x divide-zinc-100 dark:divide-zinc-800">
          {[['Entradas', data.entradas], ['Saídas', data.saidas], ['Resultado', data.entradas + data.saidas]].map(([r, v]) => (
            <div key={r} className="px-3 py-2.5 sm:px-4 sm:py-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{r}</p>
              <Valor valor={v} cor={r === 'Saídas' ? 'neutro' : 'auto'} compacto className="block text-sm font-semibold sm:hidden" />
              <Valor valor={v} cor={r === 'Saídas' ? 'neutro' : 'auto'} className="hidden text-lg font-semibold sm:block" />
            </div>
          ))}
        </Cartao>
      )}

      {error && <ErroCarga erro={error} tentar={() => mutate()} />}

      <Cartao className="p-1.5 md:p-3">
        {isLoading && !data && <div className="p-3"><ListaEsqueleto linhas={8} /></div>}
        {data && !grupos.length && (
          <Vazio icone={BsListUl} titulo="Nada por aqui">Nenhum lançamento com esses filtros.</Vazio>
        )}
        {grupos.map((g) => {
          const totalDia = g.itens.reduce((t, l) => t + (l.transferencia ? 0 : l.valor), 0);
          return (
            <section key={g.data} className="mb-1">
              <div className="flex items-baseline justify-between px-2 pb-1 pt-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <h3 className="capitalize">{dataRelativa(g.data, hoje)}</h3>
                <Valor valor={totalDia} cor="neutro" />
              </div>
              <ul>
                {g.itens.map((l) => <ItemLancamento key={l.id} l={l} hoje={hoje} mostrarData={false} aoAbrir={abrirDetalhe} aoEfetivar={efetivar} />)}
              </ul>
            </section>
          );
        })}
        {data && data.total > data.itens.length && (
          <div className="p-3 text-center">
            <Botao variante="secundario" onClick={() => setLimite((l) => l + PAGINA)} carregando={isLoading}>
              Carregar mais ({data.total - data.itens.length} restantes)
            </Botao>
          </div>
        )}
      </Cartao>
    </Estrutura>
  );
}
