import { useState } from 'react';
import { BsSearch } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import AbasInvestimentos from '@/components/investimentos/Abas';
import {
  Cartao, Esqueleto, ErroCarga, Vazio, Selo, Aviso,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import { useApi } from '@/lib/cliente';
import { brl } from '@/lib/format';

const n = (v, d = 2) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));
const p = (v) => (v == null ? '—' : `${Number(v).toFixed(1).replace('.', ',')}%`);
const r$ = (v) => (v == null ? '—' : brl(v));

function Indicador({ rotulo, valor, dica }) {
  return (
    <div title={dica}>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{rotulo}</dt>
      <dd className="num text-sm font-semibold">{valor}</dd>
    </div>
  );
}

function CartaoAtivo({ a }) {
  const margemBazin = a.precoTetoBazin && a.preco ? (a.precoTetoBazin - a.preco) / a.preco : null;
  const margemGraham = a.precoTetoGraham && a.preco ? (a.precoTetoGraham - a.preco) / a.preco : null;
  return (
    <Cartao className="p-4">
      <div className="mb-3 flex items-start gap-3">
        {a.logo
          ? <img src={a.logo} alt="" className="h-10 w-10 rounded-xl bg-white object-contain" loading="lazy" />
          : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-xs font-bold dark:bg-zinc-800">{a.ticker.slice(0, 4)}</span>}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{a.ticker} <span className="font-normal text-zinc-500">{a.tipo}</span></p>
          <p className="truncate text-xs text-zinc-500">{a.nome}{a.setor ? ` · ${a.setor}` : ''}</p>
        </div>
        <div className="text-right">
          <p className="num font-semibold">{r$(a.preco)}</p>
          {a.varDia != null && <p className={`num text-xs ${a.varDia >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{a.varDia >= 0 ? '+' : ''}{p(a.varDia)}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-x-3 gap-y-2 sm:grid-cols-4">
        <Indicador rotulo="P/L" valor={n(a.pl)} />
        <Indicador rotulo="P/VP" valor={n(a.pvp)} />
        <Indicador rotulo="Div. Yield" valor={p(a.dy)} />
        <Indicador rotulo="ROE" valor={p(a.roe)} />
        <Indicador rotulo="EV/EBITDA" valor={n(a.evEbitda)} />
        <Indicador rotulo="Marg. líquida" valor={p(a.margem)} />
        <Indicador rotulo="Dív.líq/EBITDA" valor={n(a.netDebtEbitda)} />
        <Indicador rotulo="FCF yield" valor={p(a.fcfYield)} />
      </dl>
      {(a.precoTetoBazin || a.precoTetoGraham || a.precoAlvo) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
          {a.precoTetoBazin && <Selo tom={margemBazin > 0 ? 'verde' : 'neutro'}>Teto Bazin {brl(a.precoTetoBazin)}</Selo>}
          {a.precoTetoGraham && <Selo tom={margemGraham > 0 ? 'verde' : 'neutro'}>Graham {brl(a.precoTetoGraham)}</Selo>}
          {a.precoAlvo && <Selo>Alvo analistas {brl(a.precoAlvo)}{a.numAnalistas ? ` (${a.numAnalistas})` : ''}</Selo>}
        </div>
      )}
    </Cartao>
  );
}

export default function Valuation() {
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const carteira = useApi('/api/investimentos/valuation', { revalidateOnFocus: false });
  const pesquisa = useApi(busca ? `/api/investimentos/valuation?search=${encodeURIComponent(busca)}` : null, { revalidateOnFocus: false });

  return (
    <Estrutura titulo="Investimentos" subtitulo="Indicadores dos ativos (Brapi)">
      <AbasInvestimentos />
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setBusca(texto.trim().toUpperCase()); }}>
        <div className="relative flex-1">
          <BsSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pesquisar ticker, ex.: ITSA4" className="campo pl-9 uppercase" aria-label="Ticker" />
        </div>
        <Botao type="submit">Ver</Botao>
      </form>
      {busca && (
        <div className="mb-6">
          {pesquisa.error && <ErroCarga erro={pesquisa.error} />}
          {!pesquisa.data && !pesquisa.error && <Esqueleto className="h-40 rounded-2xl" />}
          {pesquisa.data?.ativo && <CartaoAtivo a={pesquisa.data.ativo} />}
        </div>
      )}
      {carteira.error && (
        <Aviso tom="alerta" titulo="Cotações indisponíveis">
          {carteira.error.message}. Sem a variável BRAPI_TOKEN a Brapi limita os dados detalhados.
        </Aviso>
      )}
      {!carteira.data && !carteira.error && <div className="grid gap-3 md:grid-cols-2">{[1, 2].map((i) => <Esqueleto key={i} className="h-48 rounded-2xl" />)}</div>}
      {carteira.data && (carteira.data.ativos.length
        ? <div className="grid gap-3 md:grid-cols-2">{carteira.data.ativos.map((a) => <CartaoAtivo key={a.ticker} a={a} />)}</div>
        : <Cartao><Vazio titulo="Nenhuma ação, FII ou ETF na carteira" /></Cartao>)}
      <p className="mt-4 text-xs text-zinc-500">Teto Bazin: preço com dividendos de 6% a.a. Graham: √(22,5 × LPA × VPA). Indicadores servem de ponto de partida, não de recomendação.</p>
    </Estrutura>
  );
}
