import { useRouter } from 'next/router';
import { BsCashStack } from 'react-icons/bs';
import PlanoQuitacao from '@/components/dividas/PlanoQuitacao';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, BarraProgresso, ListaEsqueleto, Vazio, ErroCarga, Selo, Alternador,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import { useApi } from '@/lib/cliente';
import { dataCurta, hojeISO } from '@/lib/format';

export default function Dividas() {
  const router = useRouter();
  const aba = router.query.aba === 'lista' ? 'lista' : 'plano';
  const { data, error, mutate } = useApi('/api/dividas');
  const ano = Number(hojeISO().slice(0, 4));
  const lista = (data?.lista || []).slice().sort((a, b) => b.restante - a.restante);

  return (
    <Estrutura titulo="Dívidas e parcelamentos" subtitulo="Da aba Pagamentos da planilha">
      <Alternador className="mb-4" rotulo="Visão" valor={aba} aoMudar={(v) => router.replace({ query: { aba: v } }, undefined, { shallow: true })}
        opcoes={[{ valor: 'plano', rotulo: 'Plano de quitação' }, { valor: 'lista', rotulo: 'Todas as dívidas' }]} />
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {aba === 'plano' && data && <PlanoQuitacao lista={data.lista} />}
      {aba === 'lista' && (<>
      {data && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[['Falta pagar', data.totalRestante], ['Para quitar hoje', data.totalQuitacao], ['Parcelas por mês', data.parcelasMensais]].map(([r, v]) => (
            <Cartao key={r} className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{r}</p>
              <Valor valor={v} cor="neutro" className="text-xl font-bold" />
            </Cartao>
          ))}
          <Cartao className="p-4">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Atrasadas</p>
            <p className={`text-xl font-bold ${data.atrasadas ? 'text-rose-600 dark:text-rose-400' : ''}`}>{data.atrasadas}</p>
          </Cartao>
        </div>
      )}
      {!data && !error && <Cartao className="p-4"><ListaEsqueleto /></Cartao>}
      <div className="grid gap-3 md:grid-cols-2">
        {lista.map((d) => {
          const atrasada = d.status.toLowerCase() === 'atrasado';
          return (
            <Cartao key={d.linha} className={`p-4 ${atrasada ? 'border-rose-200 dark:border-rose-900/60' : ''}`}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{d.detalhes || d.descricao}</p>
                  <p className="text-xs text-zinc-500">{d.descricao}{d.parcelas > 1 && ` · ${d.pagas} de ${d.parcelas} parcelas`}</p>
                </div>
                <Selo tom={atrasada ? 'vermelho' : 'verde'}>{d.status || '—'}</Selo>
              </div>
              {d.parcelas > 1 && <BarraProgresso fracao={d.progresso} tom={atrasada ? 'vermelho' : 'marca'} className="mb-3 h-1.5" />}
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs text-zinc-500">Falta</dt><dd><Valor valor={d.restante} cor="neutro" className="font-semibold" /></dd></div>
                <div><dt className="text-xs text-zinc-500">Parcela</dt><dd><Valor valor={d.parcela} cor="neutro" /></dd></div>
                <div>
                  <dt className="text-xs text-zinc-500">Quitar</dt>
                  <dd><Valor valor={d.quitacao} cor="neutro" />{d.desconto > 1 && <span className="block text-xs text-emerald-600 dark:text-emerald-400">economiza <Valor valor={d.desconto} cor="neutro" /></span>}</dd>
                </div>
              </dl>
              {(d.ultimoPagamento || d.vencimento) && (
                <p className="mt-3 text-xs text-zinc-500">
                  {d.ultimoPagamento && <>Última parcela em {dataCurta(d.ultimoPagamento, { anoRef: ano })}</>}
                  {d.vencimento && <>Vence em {dataCurta(d.vencimento, { anoRef: ano })}</>}
                </p>
              )}
            </Cartao>
          );
        })}
      </div>
      {data && !lista.length && <Cartao><Vazio icone={BsCashStack} titulo="Nenhuma dívida cadastrada" /></Cartao>}
      </>)}
    </Estrutura>
  );
}
