import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { BsArrowUpRight, BsArrowDownRight, BsChevronLeft, BsChevronRight, BsPieChart } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, Alternador, SeletorMes, Esqueleto, ErroCarga, Vazio,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import { BarrasHorizontais, Colunas } from '@/components/ui/Graficos';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useApi, qs } from '@/lib/cliente';
import {
  brl, pct, competenciaAtual, hojeISO, isoDe, diasNoMes, MESES_CURTOS, dataCurta, somarDias,
} from '@/lib/format';

const MODOS = [
  { valor: 'mes', rotulo: 'Mês' },
  { valor: '30d', rotulo: '30 dias' },
  { valor: 'personalizado', rotulo: 'Período' },
  { valor: 'ano', rotulo: 'Ano' },
];
const FONTES = [
  { valor: 'conta,credito,vr', rotulo: 'Tudo' },
  { valor: 'conta', rotulo: 'Conta' },
  { valor: 'credito', rotulo: 'Crédito' },
  { valor: 'vr', rotulo: 'VR' },
];

function Variacao({ atual, anterior, inverso = false }) {
  if (!anterior) return <span className="text-xs text-zinc-400">sem comparação</span>;
  const v = (atual - anterior) / anterior;
  const bom = inverso ? v < 0 : v > 0;
  const Icone = v >= 0 ? BsArrowUpRight : BsArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${Math.abs(v) < 0.005 ? 'text-zinc-500' : bom ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
      <Icone className="h-3 w-3" aria-hidden="true" />{pct(Math.abs(v))} vs. período anterior
    </span>
  );
}

function Periodo({ de, ate, fontes, competencia }) {
  const { abrirDetalhe } = useLancamentos();
  const { data: r, error, mutate } = useApi(`/api/relatorio${qs({ de, ate, fontes })}`);
  const [tipo, setTipo] = useState('DESPESA');
  if (error) return <ErroCarga erro={error} tentar={() => mutate()} />;
  if (!r) return <div className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((i) => <Esqueleto key={i} className="h-24 rounded-2xl" />)}</div>;

  const categorias = tipo === 'DESPESA' ? r.categoriasDespesa : r.categoriasReceita;
  const linkCategoria = (c) => `/lancamentos${qs({ categoria: c, mes: competencia || 'todos' })}`;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Cartao className="p-4">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Gastos</p>
          <Valor valor={r.despesas} cor="neutro" className="text-2xl font-bold" />
          <div><Variacao atual={r.despesas} anterior={r.anterior.despesas} inverso /></div>
        </Cartao>
        <Cartao className="p-4">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Receitas</p>
          <Valor valor={r.receitas} cor="neutro" className="text-2xl font-bold" />
          <div><Variacao atual={r.receitas} anterior={r.anterior.receitas} /></div>
        </Cartao>
        <Cartao className="p-4">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Média de gasto por dia</p>
          <Valor valor={r.mediaDiaria} cor="neutro" className="text-2xl font-bold" />
          <p className="text-xs text-zinc-500">em {r.duracao} dias · resultado <Valor valor={r.resultado} sinal /></p>
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Cartao className="p-4 md:p-5 lg:col-span-3">
          <TituloSecao acao={<Alternador tamanho="p" rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={[{ valor: 'DESPESA', rotulo: 'Gastos' }, { valor: 'RECEITA', rotulo: 'Receitas' }]} />}>
            Por categoria
          </TituloSecao>
          {categorias.length ? (
            <BarrasHorizontais
              itens={categorias.map((c) => ({ rotulo: c.categoria, valor: c.total, extra: pct(c.pct), anterior: c.anterior }))}
              aoClicar={(i) => window.location.assign(linkCategoria(i.rotulo))}
            />
          ) : <Vazio icone={BsPieChart} titulo="Nada no período" />}
          <p className="mt-4 text-xs text-zinc-500">Pagamentos de fatura não entram (as compras do cartão já estão contadas). Toque numa categoria para ver os lançamentos.</p>
        </Cartao>

        <Cartao className="p-4 md:p-5 lg:col-span-2">
          <TituloSecao>Maiores gastos</TituloSecao>
          {r.maioresGastos.length
            ? <ul className="-mx-2">{r.maioresGastos.map((l) => <ItemLancamento key={l.id} l={l} aoAbrir={abrirDetalhe} />)}</ul>
            : <Vazio titulo="Sem gastos no período" />}
        </Cartao>
      </div>

      {r.duracao <= 62 && r.despesas > 0 && (
        <Cartao className="p-4 md:p-5">
          <TituloSecao>Gasto por dia</TituloSecao>
          <Colunas
            itens={r.serie.map((d) => ({ rotulo: String(Number(d.data.slice(8))), valor: d.despesas, detalhe: `Gastos em ${dataCurta(d.data)}` }))}
            descricao="Gastos por dia no período"
          />
        </Cartao>
      )}

      {categorias.length > 0 && (
        <details className="cartao p-4 text-sm">
          <summary className="cursor-pointer font-medium">Ver tabela por categoria</summary>
          <table className="mt-3 w-full">
            <thead className="text-xs text-zinc-500"><tr><th className="py-1 text-left font-medium">Categoria</th><th className="py-1 text-right font-medium">Período</th><th className="py-1 text-right font-medium">Anterior</th><th className="py-1 text-right font-medium">Qtd.</th></tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {categorias.map((c) => (
                <tr key={c.categoria}>
                  <td className="py-1.5"><Link className="hover:underline" href={linkCategoria(c.categoria)}>{c.categoria}</Link></td>
                  <td className="num py-1.5 text-right">{brl(c.total)}</td>
                  <td className="num py-1.5 text-right text-zinc-500">{brl(c.anterior)}</td>
                  <td className="num py-1.5 text-right text-zinc-500">{c.qtd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}

function Ano() {
  const [ano, setAno] = useState(Number(hojeISO().slice(0, 4)));
  const [mesSel, setMesSel] = useState(null);
  const { data, error, mutate } = useApi(`/api/anual?ano=${ano}`);
  if (error) return <ErroCarga erro={error} tentar={() => mutate()} />;
  const m = mesSel != null && data ? data.meses[mesSel] : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setAno(ano - 1)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Ano anterior"><BsChevronLeft /></button>
        <span className="num min-w-[4rem] text-center font-semibold">{ano}</span>
        <button type="button" onClick={() => setAno(ano + 1)} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Próximo ano"><BsChevronRight /></button>
      </div>
      {!data && <Esqueleto className="h-60 rounded-2xl" />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[['Receitas', data.totais.receitas], ['Custo de vida', data.totais.custoDeVida], ['Investido', data.totais.economias], ['Sobra', data.totais.sobra]].map(([r, v]) => (
              <Cartao key={r} className="p-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{r}</p>
                <Valor valor={v} cor={r === 'Sobra' ? 'auto' : 'neutro'} className="text-xl font-bold" />
                {r === 'Investido' && data.totais.receitas > 0 && <p className="text-xs text-zinc-500">{pct(data.totais.taxaPoupanca)} da renda</p>}
              </Cartao>
            ))}
          </div>
          <Cartao className="p-4 md:p-5">
            <TituloSecao>Sobra por mês</TituloSecao>
            <Colunas
              itens={data.meses.map((x, i) => ({ rotulo: MESES_CURTOS[i], valor: x.sobra, detalhe: `Sobra em ${x.nome}` }))}
              descricao={`Sobra mensal em ${ano}`}
              aoClicar={(_, i) => setMesSel(mesSel === i ? null : i)}
              selecionado={mesSel}
            />
            <p className="mt-2 text-xs text-zinc-500">Sobra = receitas − contas fixas − dia a dia − faturas − investido (só a conta corrente, contando a partir de 15/06/2026). Toque num mês para detalhar.</p>
          </Cartao>
          {m && (
            <Cartao className="p-4 md:p-5">
              <TituloSecao>{m.nome}</TituloSecao>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-4">
                {[['Receitas', m.receitas], ['Contas fixas', m.fixas], ['Dia a dia', m.diariosReais], ['Faturas', m.cartao], ['Investido', m.economias], ['Custo de vida', m.custoDeVida], ['Sobra', m.sobra], ['Média diária', m.diarioMedio]].map(([r, v]) => (
                  <div key={r}><dt className="text-zinc-500">{r}</dt><dd><Valor valor={v} cor="neutro" className="font-semibold" /></dd></div>
                ))}
              </dl>
            </Cartao>
          )}
        </>
      )}
    </div>
  );
}

export default function Relatorios() {
  const router = useRouter();
  const modo = MODOS.some((m) => m.valor === router.query.modo) ? router.query.modo : 'mes';
  const [comp, setComp] = useState(competenciaAtual());
  const [fontes, setFontes] = useState('conta,credito,vr');
  const hoje = hojeISO();
  const [personal, setPersonal] = useState({ de: somarDias(hoje, -89), ate: hoje });

  let de; let ate;
  if (modo === 'mes') {
    const [a, mm] = comp.split('-').map(Number);
    de = isoDe(a, mm, 1);
    ate = isoDe(a, mm, diasNoMes(a, mm));
  } else if (modo === '30d') {
    de = somarDias(hoje, -29);
    ate = hoje;
  } else {
    ({ de, ate } = personal);
  }

  return (
    <Estrutura titulo="Relatórios" subtitulo="Para onde o dinheiro foi">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Alternador rotulo="Período" opcoes={MODOS} valor={modo} aoMudar={(v) => router.replace({ query: { modo: v } }, undefined, { shallow: true })} />
        {modo !== 'ano' && <Alternador rotulo="Origem" opcoes={FONTES} valor={fontes} aoMudar={setFontes} />}
        {modo === 'mes' && <SeletorMes competencia={comp} aoMudar={setComp} />}
        {modo === 'personalizado' && (
          <div className="flex items-center gap-2 text-sm">
            <label className="sr-only" htmlFor="de">De</label>
            <input id="de" type="date" className="campo h-9 w-auto py-1" value={personal.de} max={personal.ate} onChange={(e) => e.target.value && setPersonal((p) => ({ ...p, de: e.target.value }))} />
            <span className="text-zinc-500">até</span>
            <label className="sr-only" htmlFor="ate">Até</label>
            <input id="ate" type="date" className="campo h-9 w-auto py-1" value={personal.ate} min={personal.de} onChange={(e) => e.target.value && setPersonal((p) => ({ ...p, ate: e.target.value }))} />
          </div>
        )}
      </div>
      {modo === 'ano' ? <Ano /> : <Periodo de={de} ate={ate} fontes={fontes} competencia={modo === 'mes' ? comp : null} />}
    </Estrutura>
  );
}
