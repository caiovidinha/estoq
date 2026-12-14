import { useMemo, useState } from 'react';
import Estrutura from '@/components/layout/Estrutura';
import AbasInvestimentos from '@/components/investimentos/Abas';
import {
  Cartao, TituloSecao, Esqueleto, ErroCarga, Selo, Rotulo, Aviso,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import { useApi } from '@/lib/cliente';
import { brl, parseValor } from '@/lib/format';

const fmtPct = (v) => `${(v || 0).toFixed(1).replace('.', ',')}%`;

/** Distribui um aporte entre as classes abaixo do alvo, aproximando cada uma da meta. */
function distribuirAporte(recs, patrimonio, aporte) {
  const total = patrimonio + aporte;
  const falta = recs.map((r) => ({ tipo: r.tipo, falta: Math.max(0, (r.alvoPct / 100) * total - r.valorAtual) }));
  const soma = falta.reduce((t, f) => t + f.falta, 0);
  if (!soma) return [];
  return falta.filter((f) => f.falta > 0).map((f) => ({ tipo: f.tipo, valor: (f.falta / soma) * aporte }));
}

export default function Rebalanceamento() {
  const { data, error, mutate } = useApi('/api/investimentos/rebalanceamento', { revalidateOnFocus: false });
  const [aporte, setAporte] = useState('');
  const valorAporte = parseValor(aporte);
  const plano = useMemo(
    () => (data && valorAporte > 0 ? distribuirAporte(data.recomendacoes, data.patrimonioTotal, valorAporte) : []),
    [data, valorAporte],
  );

  return (
    <Estrutura titulo="Investimentos" subtitulo="Alocação atual × alvo (aba Alocacao)">
      <AbasInvestimentos />
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {!data && !error && <Esqueleto className="h-64 rounded-2xl" />}
      {data && !data.temAlvo && <Aviso tom="info">Defina os percentuais-alvo na aba Alocacao da planilha.</Aviso>}
      {data && (
        <div className="grid gap-4 lg:grid-cols-5">
          <Cartao className="p-4 md:p-5 lg:col-span-3">
            <TituloSecao>Classes</TituloSecao>
            <ul className="space-y-4">
              {data.recomendacoes.map((r) => (
                <li key={r.tipo}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{r.tipo}</span>
                    <span className="text-zinc-500">
                      <span className="num font-semibold text-zinc-800 dark:text-zinc-200">{fmtPct(r.atualPct)}</span> de {fmtPct(r.alvoPct)}
                      {r.status !== 'ok' && <Selo tom={r.status === 'subponderado' ? 'ambar' : 'neutro'} className="ml-2">{r.status === 'subponderado' ? 'abaixo' : 'acima'}</Selo>}
                    </span>
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" role="img" aria-label={`${r.tipo}: ${fmtPct(r.atualPct)} atual, alvo ${fmtPct(r.alvoPct)}`}>
                    <div className="h-full rounded-full bg-marca-500 dark:bg-marca-400" style={{ width: `${Math.min(100, r.atualPct)}%` }} />
                    <div className="absolute inset-y-0 w-0.5 bg-zinc-900 dark:bg-zinc-100" style={{ left: `${Math.min(99.5, r.alvoPct)}%` }} title="alvo" />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500"><Valor valor={r.valorAtual} cor="neutro" /> hoje</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-zinc-500">Barra: quanto a classe pesa hoje. Traço: o alvo.</p>
          </Cartao>
          <Cartao className="h-fit p-4 md:p-5 lg:col-span-2">
            <TituloSecao>Onde colocar o próximo aporte</TituloSecao>
            <Rotulo htmlFor="aporte">Valor do aporte</Rotulo>
            <div className="relative mb-4">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">R$</span>
              <input id="aporte" inputMode="decimal" value={aporte} onChange={(e) => setAporte(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="1.000,00" className="campo num pl-10" />
            </div>
            {plano.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {plano.map((p) => (
                  <li key={p.tipo} className="flex justify-between"><span>{p.tipo}</span><span className="num font-semibold">{brl(p.valor)}</span></li>
                ))}
              </ul>
            ) : valorAporte > 0 ? <p className="text-sm text-zinc-500">A carteira já está no alvo; divida o aporte conforme os percentuais.</p>
              : <p className="text-sm text-zinc-500">Digite um valor para ver a divisão que mais aproxima a carteira do alvo, sem vender nada.</p>}
          </Cartao>
        </div>
      )}
    </Estrutura>
  );
}
