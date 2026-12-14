import { BsGraphUpArrow } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import AbasInvestimentos from '@/components/investimentos/Abas';
import {
  Cartao, TituloSecao, Esqueleto, ErroCarga, Vazio, Selo,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import { BarrasHorizontais } from '@/components/ui/Graficos';
import { useApi } from '@/lib/cliente';
import { brl, pct } from '@/lib/format';

const pctNum = (v) => `${(v || 0).toFixed(2).replace('.', ',')}%`;

export default function Carteira() {
  const { data, error, mutate } = useApi('/api/investimentos/patrimonio', { revalidateOnFocus: false });
  const ativos = (data?.ativos || []).slice().sort((a, b) => b.valorAtual - a.valorAtual);
  const porTipo = Object.entries(data?.patrimonioPorTipo || {}).sort((a, b) => b[1] - a[1]);

  return (
    <Estrutura titulo="Investimentos" subtitulo="Carteira da aba Carteira, com cotações da Brapi">
      <AbasInvestimentos />
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {!data && !error && <div className="grid gap-3 md:grid-cols-3">{[1, 2, 3].map((i) => <Esqueleto key={i} className="h-24 rounded-2xl" />)}</div>}
      {data && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Cartao className="col-span-2 p-4 md:col-span-1">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Patrimônio</p>
              <Valor valor={data.patrimonioTotal} cor="neutro" className="text-2xl font-bold" />
            </Cartao>
            <Cartao className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Investido</p>
              <Valor valor={data.custoTotalGeral} cor="neutro" className="text-lg font-semibold" />
            </Cartao>
            <Cartao className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Rendimento</p>
              <Valor valor={data.ganhoTotal} sinal className="text-lg font-semibold" />
              <p className="text-xs text-zinc-500">{pctNum(data.ganhoPorcentagem)}</p>
            </Cartao>
            <Cartao className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Hoje</p>
              <Valor valor={data.variacaoHoje} sinal className="text-lg font-semibold" />
            </Cartao>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Cartao className="p-4 md:p-5">
              <TituloSecao>Por tipo</TituloSecao>
              <BarrasHorizontais itens={porTipo.map(([t, v]) => ({ rotulo: t, valor: v, extra: pct(data.patrimonioTotal ? v / data.patrimonioTotal : 0) }))} />
            </Cartao>
            <Cartao className="overflow-x-auto lg:col-span-2">
              {ativos.length ? (
                <table className="w-full min-w-[560px] text-sm">
                  <caption className="sr-only">Ativos da carteira</caption>
                  <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
                    <tr>
                      <th scope="col" className="px-4 py-2 text-left font-medium">Ativo</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Valor</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Rendimento</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Peso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {ativos.map((a) => (
                      <tr key={a.ticker}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium">{a.ticker}</p>
                          <p className="text-xs text-zinc-500">
                            {a.tipo}{a.quantidade && a.temCotacao ? ` · ${a.quantidade} × ${brl(a.precoAtual)}` : ''}
                            {a.vencimento && ` · vence ${a.vencimento}`}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-right"><Valor valor={a.valorAtual} cor="neutro" className="font-semibold" /></td>
                        <td className="px-4 py-2.5 text-right">
                          <Valor valor={a.ganho} sinal />
                          <span className="block text-xs text-zinc-500">{pctNum(a.ganhoPercent)}</span>
                        </td>
                        <td className="num px-4 py-2.5 text-right text-zinc-500">{pctNum(a.pesoCarteira)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Vazio icone={BsGraphUpArrow} titulo="Carteira vazia">Cadastre ativos na aba Carteira.</Vazio>}
              {ativos.some((a) => !a.temCotacao && ['Ações', 'FIIs', 'ETF', 'BDR'].includes(a.tipo)) && (
                <p className="px-4 py-2 text-xs text-zinc-500"><Selo tom="ambar">sem cotação</Selo> Configure BRAPI_TOKEN para preços atualizados.</p>
              )}
            </Cartao>
          </div>
        </>
      )}
    </Estrutura>
  );
}
