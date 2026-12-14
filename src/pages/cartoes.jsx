import { useEffect, useMemo, useState } from 'react';
import { BsCreditCard, BsPlusLg, BsCheckCircleFill } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, BarraProgresso, ListaEsqueleto, Vazio, ErroCarga, Selo, Esqueleto,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useApi, qs } from '@/lib/cliente';
import { nomeCompetencia, competenciaAtual, hojeISO, somarMeses } from '@/lib/format';

function tomUso(p) {
  if (p > 0.9) return 'vermelho';
  if (p > 0.6) return 'ambar';
  return 'marca';
}

export default function Cartoes() {
  const { data, error, isLoading, mutate } = useApi('/api/cartoes');
  const { abrirDetalhe, abrirNovo } = useLancamentos();
  const cartoes = useMemo(() => (data?.cartoes || []).filter((c) => c.limite > 0 || c.faturas.length), [data]);
  const [nome, setNome] = useState(null);
  const [comp, setComp] = useState(null);

  const cartao = cartoes.find((c) => c.nome === nome) || cartoes[0];
  useEffect(() => {
    if (!cartao) return;
    if (!comp || !cartao.faturas.some((f) => f.competencia === comp)) {
      setComp(cartao.proximaFatura?.competencia || cartao.faturas.at(-1)?.competencia || competenciaAtual());
    }
  }, [cartao, comp]);

  const { data: fatura, isLoading: carregandoFatura } = useApi(cartao && comp ? `/api/cartoes${qs({ cartao: cartao.nome, competencia: comp })}` : null);
  const totalLimite = cartoes.reduce((t, c) => t + c.limite, 0);
  const totalDisp = cartoes.reduce((t, c) => t + c.disponivel, 0);
  const hoje = hojeISO();

  // Mostra as faturas dos últimos 6 meses até as futuras
  const faturasVisiveis = (cartao?.faturas || []).filter((f) => f.competencia >= somarMeses(competenciaAtual(hoje), -6));

  return (
    <Estrutura titulo="Cartões" subtitulo={data ? `${cartoes.length} cartões · limite livre total` : ' '}
      acoes={cartao && <Botao tamanho="p" variante="secundario" onClick={() => abrirNovo({ fonte: 'credito', conta: cartao.nome, efetivado: false })}><BsPlusLg /> Compra</Botao>}>
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}

      {data && (
        <Cartao className="mb-4 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Limite livre somando todos</p>
            <Valor valor={totalDisp} cor="neutro" className="text-2xl font-bold" />
          </div>
          <div className="w-full max-w-xs">
            <BarraProgresso fracao={totalLimite ? 1 - totalDisp / totalLimite : 0} />
            <p className="mt-1 text-right text-xs text-zinc-500"><Valor valor={totalLimite} cor="neutro" /> de limite total</p>
          </div>
        </Cartao>
      )}

      <div className="-mx-4 mb-6 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {isLoading && !data && [1, 2, 3].map((i) => <Esqueleto key={i} className="h-36 w-64 shrink-0 rounded-2xl md:w-auto" />)}
        {cartoes.map((c) => {
          const on = c.nome === cartao?.nome;
          return (
            <button key={c.nome} type="button" onClick={() => { setNome(c.nome); setComp(null); }} aria-pressed={on}
              className={`w-64 shrink-0 snap-start rounded-2xl border p-4 text-left transition-colors md:w-auto ${on
                ? 'border-marca-500 bg-marca-50/60 ring-1 ring-marca-500 dark:bg-marca-950/40'
                : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900'}`}>
              <div className="mb-3 flex items-center gap-2">
                <BsCreditCard className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                <span className="font-semibold">{c.nome}</span>
              </div>
              <Valor valor={c.disponivel} cor="neutro" className="text-xl font-bold" />
              <p className="mb-2 text-xs text-zinc-500">livres de <Valor valor={c.limite} cor="neutro" /></p>
              <BarraProgresso className="h-1.5" fracao={c.usoPct} tom={tomUso(c.usoPct)} />
              <p className="mt-2 text-xs text-zinc-500">
                {c.comprometido > c.limite && c.limite > 0
                  ? <span className="text-rose-600 dark:text-rose-400">Em aberto passa do limite</span>
                  : <><Valor valor={c.comprometido} cor="neutro" /> em aberto</>}
              </p>
            </button>
          );
        })}
      </div>

      {cartao && (
        <Cartao className="p-4 md:p-5">
          <TituloSecao>Faturas · {cartao.nome}</TituloSecao>
          {faturasVisiveis.length ? (
            <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
              {faturasVisiveis.map((f) => {
                const on = f.competencia === comp;
                return (
                  <button key={f.competencia} type="button" onClick={() => setComp(f.competencia)} aria-pressed={on}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-left ${on ? 'border-marca-500 bg-marca-50 dark:bg-marca-950/50' : 'border-zinc-200 dark:border-zinc-800'}`}>
                    <span className="block text-xs capitalize text-zinc-500">{nomeCompetencia(f.competencia, { curto: true })}</span>
                    <Valor valor={f.total} cor="neutro" className="text-sm font-semibold" />
                    {f.paga && <BsCheckCircleFill className="ml-1 inline h-3 w-3 text-emerald-500" aria-label="paga" />}
                  </button>
                );
              })}
            </div>
          ) : <p className="mb-4 text-sm text-zinc-500">Sem compras recentes.</p>}

          {fatura && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-sm dark:bg-zinc-800/50">
              <span>
                Total <Valor valor={fatura.total} cor="neutro" className="font-semibold" />
                {fatura.aberto > 0 && <> · <Valor valor={fatura.aberto} cor="neutro" /> em aberto</>}
              </span>
              {fatura.pagamento ? (
                <button type="button" onClick={() => abrirDetalhe(fatura.pagamento)} className="text-xs font-medium text-marca-600 hover:underline dark:text-marca-400">
                  Pagamento na conta: {fatura.pagamento.efetivado ? 'pago' : 'pendente'} →
                </button>
              ) : <Selo>Sem pagamento lançado na conta</Selo>}
            </div>
          )}
          {carregandoFatura && !fatura && <ListaEsqueleto linhas={4} />}
          {fatura && (fatura.itens.length ? (
            <ul className="-mx-2">{fatura.itens.map((l) => <ItemLancamento key={l.id} l={l} hoje={hoje} aoAbrir={abrirDetalhe} />)}</ul>
          ) : <Vazio titulo="Nenhuma compra nesta fatura" />)}
        </Cartao>
      )}

      {data && !cartoes.length && <Cartao><Vazio icone={BsCreditCard} titulo="Nenhum cartão">Cadastre cartões na aba Configurações da planilha.</Vazio></Cartao>}
    </Estrutura>
  );
}

