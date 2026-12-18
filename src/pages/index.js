import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BsArrowRight, BsBank, BsCreditCard, BsCupHot, BsCalendarCheck, BsListUl, BsHeartFill } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, Esqueleto, ListaEsqueleto, Vazio, Aviso, ErroCarga, BarraProgresso,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useApi } from '@/lib/cliente';
import { useConfig } from '@/hooks/useConfig';
import { brl, dataCurta, nomeCompetencia, partesISO, parseValor, pct } from '@/lib/format';

function dataPorExtenso(iso) {
  if (!iso) return '';
  const { ano, mes, dia } = partesISO(iso);
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(ano, mes - 1, dia)));
}

function DestaqueCasamento() {
  const [reserva, setReserva] = useState(null);
  useEffect(() => setReserva(parseValor(localStorage.getItem('cashflow:reserva') || '2.000')), []);
  const { data: c } = useApi(reserva == null ? null : `/api/casamento?reserva=${reserva}`);
  if (!c || c.formatoInvalido || c.diasAte == null || c.diasAte < 0) return null;
  const v = c.viabilidade;
  return (
    <Link href="/casamento" className="mb-4 block rounded-2xl">
      <Cartao className="flex flex-wrap items-center gap-4 bg-gradient-to-br from-rose-50 to-marca-50 p-4 hover:border-zinc-300 dark:from-rose-950/40 dark:to-marca-950/40">
        <BsHeartFill className="h-7 w-7 shrink-0 text-rose-500" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold"><span className="num">{c.diasAte}</span> dias para o casamento</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {pct(c.progresso)} pago · falta {brl(c.totais.falta)}
            {v && (v.folga >= 0 ? ' · o dinheiro chega' : ` · faltam ${brl(-v.folga)} para fechar`)}
          </p>
        </div>
        <BarraProgresso className="h-2 w-full sm:w-40" fracao={c.progresso} />
      </Cartao>
    </Link>
  );
}

function Destaque({ icone: Icone, titulo, children, rodape, href }) {
  const corpo = (
    <Cartao className="flex h-full flex-col p-5 transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-500 dark:text-zinc-400">
        <Icone className="h-4 w-4" aria-hidden="true" /> {titulo}
      </div>
      <div className="flex-1">{children}</div>
      {rodape && <div className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">{rodape}</div>}
    </Cartao>
  );
  return href ? <Link href={href} className="block h-full rounded-2xl">{corpo}</Link> : corpo;
}

const ehCaixinha = (nome) => /caixinha|porquinho|reserva|cofrinho/i.test(nome);

/** Saldo de cada conta, com as caixinhas num grupo à parte (dinheiro guardado). */
function SaldosPorConta({ contas }) {
  const comSaldo = contas.filter((c) => c.saldo !== 0);
  const caixinhas = comSaldo.filter((c) => ehCaixinha(c.nome));
  const correntes = comSaldo.filter((c) => !ehCaixinha(c.nome));
  if (comSaldo.length < 2) return null;
  const guardado = caixinhas.reduce((t, c) => t + c.saldo, 0);
  const linha = (c) => <li key={c.nome} className="flex justify-between gap-2"><span className="truncate">{c.nome}</span><Valor valor={c.saldo} cor="neutro" /></li>;
  return (
    <div className="mt-2 space-y-2 text-xs text-zinc-500">
      {correntes.length > 0 && <ul className="space-y-0.5">{correntes.map(linha)}</ul>}
      {caixinhas.length > 0 && (
        <div className="rounded-lg bg-zinc-50 px-2 py-1.5 dark:bg-zinc-800/60">
          <p className="flex justify-between font-medium text-zinc-700 dark:text-zinc-300"><span>Guardado em caixinhas</span><Valor valor={guardado} cor="neutro" /></p>
          <ul className="mt-0.5 space-y-0.5">{caixinhas.map((c) => linha({ ...c, nome: c.nome.replace(/^caixinha\s+/i, '') }))}</ul>
        </div>
      )}
    </div>
  );
}

export default function Inicio() {
  const { data: r, error, isLoading, mutate } = useApi('/api/resumo');
  const { abrirDetalhe, efetivar, abrirNovo } = useLancamentos();
  const { planilha } = useConfig();

  return (
    <Estrutura titulo="Início" subtitulo={r ? dataPorExtenso(r.hoje) : ' '}>
      {error && !r && <ErroCarga erro={error} tentar={() => mutate()} />}

      {r && (r.diasSemLancar > 14 || r.atrasados.qtd > 0) && (
        <div className="mb-4 space-y-3">
          {r.atrasados.qtd > 0 && (
            <Aviso
              tom="alerta"
              titulo={`${r.atrasados.qtd} ${r.atrasados.qtd === 1 ? 'conta atrasada' : 'contas atrasadas'} desde ${dataCurta(r.atrasados.maisAntigo)}`}
              acao={<Link href="/agenda" className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-2 hover:underline">Revisar agora <BsArrowRight /></Link>}
            >
              {r.atrasados.entradas > 0 && <>{brl(r.atrasados.entradas)} a receber</>}
              {r.atrasados.entradas > 0 && r.atrasados.saidas < 0 && ' e '}
              {r.atrasados.saidas < 0 && <>{brl(-r.atrasados.saidas)} a pagar</>}
              {' '}ainda não foram marcados. Enquanto isso, saldo e projeções ficam imprecisos.
            </Aviso>
          )}
          {r.diasSemLancar > 14 && (
            <Aviso tom="info" titulo={`${r.diasSemLancar} dias sem lançamentos`}
              acao={<button type="button" onClick={() => abrirNovo()} className="text-sm font-semibold underline-offset-2 hover:underline">Lançar agora</button>}>
              O último foi em {dataCurta(r.ultimoLancamento)}.
            </Aviso>
          )}
        </div>
      )}

      <DestaqueCasamento />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Destaque icone={BsBank} titulo="Saldo em conta" href="/planejamento"
          rodape={r && (r.conta.porDia > 0
            ? <>Dá para gastar <strong className="num text-zinc-800 dark:text-zinc-200">{brl(r.conta.porDia)}/dia</strong> até o fim do mês</>
            : 'Sem folga projetada para este mês')}>
          {r ? <Valor valor={r.conta.saldo} cor="neutro" className="text-3xl font-bold tracking-tight" /> : <Esqueleto className="h-9 w-40" />}
          {r && <SaldosPorConta contas={r.conta.porConta} />}
        </Destaque>

        <Destaque icone={BsCupHot} titulo="Vale benefícios" href="/lancamentos?fonte=vr"
          rodape={r?.vr.proximoCredito
            ? <><strong className="num text-zinc-800 dark:text-zinc-200">{brl(r.vr.porDia)}/dia</strong> até {dataCurta(r.vr.proximoCredito.data)}</>
            : r && 'Nenhum crédito previsto'}>
          {r ? <Valor valor={r.vr.saldo} cor="neutro" className="text-3xl font-bold tracking-tight" /> : <Esqueleto className="h-9 w-32" />}
        </Destaque>

        <Destaque icone={BsCreditCard} titulo="Limite disponível" href="/cartoes"
          rodape={r && <><Valor valor={r.cartoes.comprometidoTotal} cor="neutro" /> em aberto nos cartões</>}>
          {r ? (
            <>
              <Valor valor={r.cartoes.disponivelTotal} cor="neutro" className="text-3xl font-bold tracking-tight" />
              <BarraProgresso className="mt-3 h-1.5" fracao={r.cartoes.limiteTotal ? r.cartoes.comprometidoTotal / r.cartoes.limiteTotal : 0} />
            </>
          ) : <Esqueleto className="h-9 w-36" />}
        </Destaque>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Cartao className="p-4 md:p-5">
            <TituloSecao acao={<Link href="/agenda" className="text-sm font-medium text-marca-600 hover:underline dark:text-marca-400">Agenda</Link>}>
              Próximos 10 dias
            </TituloSecao>
            {isLoading && !r && <ListaEsqueleto linhas={3} />}
            {r && (r.proximos.length ? (
              <ul className="-mx-2">
                {r.proximos.map((l) => <ItemLancamento key={l.id} l={l} hoje={r.hoje} aoAbrir={abrirDetalhe} aoEfetivar={efetivar} />)}
              </ul>
            ) : <Vazio icone={BsCalendarCheck} titulo="Nada vencendo">Nenhuma conta para pagar ou receber nos próximos dias.</Vazio>)}
          </Cartao>

          <Cartao className="p-4 md:p-5">
            <TituloSecao acao={<Link href="/lancamentos" className="text-sm font-medium text-marca-600 hover:underline dark:text-marca-400">Ver todos</Link>}>
              Últimos lançamentos
            </TituloSecao>
            {isLoading && !r && <ListaEsqueleto />}
            {r && (r.recentes.length ? (
              <ul className="-mx-2">
                {r.recentes.map((l) => <ItemLancamento key={l.id} l={l} hoje={r.hoje} aoAbrir={abrirDetalhe} />)}
              </ul>
            ) : <Vazio icone={BsListUl} titulo="Nenhum lançamento ainda" />)}
          </Cartao>
        </div>

        <div className="lg:col-span-2">
          <Cartao className="p-4 md:p-5">
            <TituloSecao acao={<Link href="/cartoes" className="text-sm font-medium text-marca-600 hover:underline dark:text-marca-400">Detalhes</Link>}>
              Cartões
            </TituloSecao>
            {!r && <ListaEsqueleto linhas={3} />}
            <ul className="space-y-4">
              {r?.cartoes.lista.filter((c) => c.limite > 0 || c.comprometido > 0).map((c) => (
                <li key={c.nome}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{c.nome}</span>
                    <span className="text-zinc-500"><Valor valor={c.disponivel} cor="neutro" /> livre</span>
                  </div>
                  <BarraProgresso className="h-1.5" fracao={c.usoPct} tom={c.usoPct > 0.9 ? 'vermelho' : c.usoPct > 0.6 ? 'ambar' : 'marca'} />
                  {c.proximaFatura && !c.proximaFatura.paga && (
                    <p className="mt-1 text-xs text-zinc-500">
                      Fatura de <span className="capitalize">{nomeCompetencia(c.proximaFatura.competencia, { semAno: true })}</span>: <Valor valor={c.proximaFatura.aberto} cor="neutro" /> em aberto
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Cartao>
        </div>
      </div>
      {planilha && <p className="mt-6 text-center text-xs text-zinc-400">Planilha: {planilha.titulo}</p>}
    </Estrutura>
  );
}
