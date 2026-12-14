import { useEffect, useMemo, useRef, useState } from 'react';
import Estrutura from '@/components/layout/Estrutura';
import AbasInvestimentos from '@/components/investimentos/Abas';
import { Cartao, TituloSecao, Rotulo, Aviso } from '@/components/ui/Basicos';
import { GraficoLinha } from '@/components/ui/Graficos';
import { useApi } from '@/lib/cliente';
import { brl, parseValor } from '@/lib/format';

const taxaMensal = (anualPct) => (1 + anualPct / 100) ** (1 / 12) - 1;
const valorFuturo = (pv, pmt, r, n) => (r === 0 ? pv + pmt * n : pv * (1 + r) ** n + pmt * (((1 + r) ** n - 1) / r));

function mesesAteMeta(pv, pmt, r, meta) {
  if (pv >= meta) return 0;
  if (r === 0) return pmt > 0 ? Math.ceil((meta - pv) / pmt) : Infinity;
  const num = meta + pmt / r;
  const den = pv + pmt / r;
  if (den <= 0 || num / den <= 0) return Infinity;
  return Math.ceil(Math.log(num / den) / Math.log(1 + r));
}

function Campo({ id, rotulo, valor, aoMudar, prefixo, sufixo, dica }) {
  return (
    <div>
      <Rotulo htmlFor={id} dica={dica}>{rotulo}</Rotulo>
      <div className="relative">
        {prefixo && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">{prefixo}</span>}
        <input id={id} inputMode="decimal" value={valor} onChange={(e) => aoMudar(e.target.value.replace(/[^\d,.]/g, ''))}
          className={`campo num ${prefixo ? 'pl-10' : ''} ${sufixo ? 'pr-10' : ''}`} />
        {sufixo && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400">{sufixo}</span>}
      </div>
    </div>
  );
}

export default function Simulador() {
  const { data } = useApi('/api/investimentos/patrimonio', { revalidateOnFocus: false });
  const [patrimonio, setPatrimonio] = useState('');
  const [aporte, setAporte] = useState('2.000');
  const [rentabilidade, setRentabilidade] = useState('10');
  const [inflacao, setInflacao] = useState('4');
  const [renda, setRenda] = useState('10.000');
  const [retirada, setRetirada] = useState('4');

  // Preenche com o patrimônio da carteira uma única vez; depois o campo é do usuário
  const preenchido = useRef(false);
  useEffect(() => {
    if (!preenchido.current && data?.patrimonioTotal != null) {
      preenchido.current = true;
      setPatrimonio(Math.round(data.patrimonioTotal).toLocaleString('pt-BR'));
    }
  }, [data]);

  const c = useMemo(() => {
    const pv = parseValor(patrimonio);
    const pmt = parseValor(aporte);
    // Juro real: tudo fica em reais de hoje
    const real = ((1 + parseValor(rentabilidade) / 100) / (1 + parseValor(inflacao) / 100) - 1) * 100;
    const r = taxaMensal(real);
    const rendaMes = parseValor(renda);
    const taxa = parseValor(retirada);
    if (rendaMes <= 0 || taxa <= 0) return null;
    const meta = (rendaMes * 12) / (taxa / 100);
    const meses = mesesAteMeta(pv, pmt, r, meta);
    const anos = Number.isFinite(meses) ? meses / 12 : null;
    const horizonte = Math.min(60, anos == null ? 40 : Math.ceil(anos) + 3);
    const pontos = Array.from({ length: horizonte + 1 }, (_, a) => ({ x: a, y: valorFuturo(pv, pmt, r, a * 12) }));
    return { pv, meta, meses, anos, real, pontos, rendaHoje: (pv * taxa) / 100 / 12 };
  }, [patrimonio, aporte, rentabilidade, inflacao, renda, retirada]);

  const anoAtual = new Date().getFullYear();

  return (
    <Estrutura titulo="Investimentos" subtitulo="Quanto falta para viver de renda">
      <AbasInvestimentos />
      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao className="space-y-4 p-4 md:p-5">
          <Campo id="pv" rotulo="Patrimônio hoje" prefixo="R$" valor={patrimonio} aoMudar={setPatrimonio} dica="da carteira" />
          <Campo id="pmt" rotulo="Aporte por mês" prefixo="R$" valor={aporte} aoMudar={setAporte} />
          <div className="grid grid-cols-2 gap-3">
            <Campo id="rent" rotulo="Rentabilidade" sufixo="% a.a." valor={rentabilidade} aoMudar={setRentabilidade} />
            <Campo id="inf" rotulo="Inflação" sufixo="% a.a." valor={inflacao} aoMudar={setInflacao} />
          </div>
          <Campo id="renda" rotulo="Renda mensal desejada" prefixo="R$" valor={renda} aoMudar={setRenda} dica="em valores de hoje" />
          <Campo id="ret" rotulo="Taxa de retirada segura" sufixo="% a.a." valor={retirada} aoMudar={setRetirada} />
        </Cartao>
        <div className="space-y-4 lg:col-span-2">
          {c ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Cartao className="bg-marca-600 p-4 text-white dark:bg-marca-700">
                  <p className="text-sm text-marca-100">Você chega lá em</p>
                  <p className="text-2xl font-bold">{c.anos == null ? 'nunca' : c.meses === 0 ? 'já chegou' : `${Math.floor(c.anos)} anos${c.meses % 12 ? ` e ${c.meses % 12} m` : ''}`}</p>
                  {c.anos != null && c.meses > 0 && <p className="text-xs text-marca-100">por volta de {anoAtual + Math.ceil(c.anos)}</p>}
                </Cartao>
                <Cartao className="p-4">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Patrimônio necessário</p>
                  <p className="num text-xl font-bold">{brl(c.meta)}</p>
                </Cartao>
                <Cartao className="p-4">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Renda que a carteira já paga</p>
                  <p className="num text-xl font-bold">{brl(c.rendaHoje)}<span className="text-sm font-medium text-zinc-500">/mês</span></p>
                </Cartao>
              </div>
              <Cartao className="p-4 md:p-5">
                <TituloSecao>Patrimônio projetado (em reais de hoje)</TituloSecao>
                <GraficoLinha pontos={c.pontos} rotuloX={(p) => `ano ${p.x}`} rotuloY="Patrimônio" descricao="Patrimônio projetado ano a ano" />
                <p className="mt-1 text-xs text-zinc-500">Juro real usado: {c.real.toFixed(2).replace('.', ',')}% a.a. Meta = renda anual ÷ taxa de retirada.</p>
              </Cartao>
            </>
          ) : <Aviso tom="info">Preencha a renda desejada e a taxa de retirada.</Aviso>}
        </div>
      </div>
    </Estrutura>
  );
}
