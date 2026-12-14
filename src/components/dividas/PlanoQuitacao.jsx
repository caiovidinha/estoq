import { useEffect, useMemo, useState } from 'react';
import { BsTrophy, BsLightningCharge } from 'react-icons/bs';
import {
  Cartao, TituloSecao, Alternador, Rotulo, Aviso, Selo, Esqueleto, Interruptor,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import { GraficoLinha } from '@/components/ui/Graficos';
import { useApi } from '@/lib/cliente';
import {
  brl, parseValor, competenciaAtual, somarMeses, nomeCompetencia,
} from '@/lib/format';
import { taxaImplicita, taxaAnual, planoDeQuitacao } from '@/lib/quitacao';

const CHAVE = 'cashflow:plano-quitacao';
const fmtTaxa = (t) => `${(t * 100).toFixed(2).replace('.', ',')}%`;

function CampoValor({ id, rotulo, dica, valor, aoMudar }) {
  return (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">R$</span>
        <input id={id} inputMode="decimal" value={valor} onChange={(e) => aoMudar(e.target.value.replace(/[^\d,.]/g, ''))} className="campo num pl-10" />
      </div>
      {dica && <p className="mt-1 text-xs text-zinc-500">{dica}</p>}
    </div>
  );
}

/** Dívidas que entram no plano: parceladas, ainda abertas (faturas de cartão ficam de fora). */
export function dividasDoPlano(lista) {
  return (lista || [])
    .filter((d) => d.faltam > 0 && d.parcela > 0 && d.descricao.toLowerCase() !== 'cartão' && d.status.toLowerCase() !== 'quitado')
    .map((d) => {
      const saldo = d.quitacao > 0 ? Math.min(d.quitacao, d.restante || d.quitacao) : d.restante;
      return {
        id: String(d.linha),
        nome: d.detalhes ? `${d.descricao} ${d.detalhes}` : d.descricao,
        saldo,
        parcela: d.parcela,
        faltam: d.faltam,
        taxaCalculada: taxaImplicita(d.parcela, d.faltam, saldo),
      };
    });
}

export default function PlanoQuitacao({ lista }) {
  const base = useMemo(() => dividasDoPlano(lista), [lista]);
  const { data: fluxo } = useApi('/api/fluxo?horizonte=1&meses=7');
  const { data: casamento } = useApi('/api/casamento');
  const [cfg, setCfg] = useState(null);

  // Preferências guardadas neste aparelho
  useEffect(() => {
    let salvo = {};
    try { salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { /* ignora */ }
    setCfg({ extra: null, aporte: '0', reserva: '2.000', estrategia: 'avalanche', taxas: {}, casamentoPrimeiro: true, ...salvo });
  }, []);
  useEffect(() => { if (cfg) localStorage.setItem(CHAVE, JSON.stringify(cfg)); }, [cfg]);

  // Sugestão: a sobra média projetada dos próximos meses
  const sobraMedia = useMemo(() => {
    const meses = (fluxo?.meses || []).slice(1, 7);
    if (!meses.length) return null;
    const media = meses.reduce((t, m) => t + m.resultado, 0) / meses.length;
    return Math.max(0, Math.floor(media / 100) * 100);
  }, [fluxo]);
  useEffect(() => {
    // Sugere a sobra projetada só na primeira vez; depois o campo é do usuário (pode apagar à vontade)
    if (cfg && cfg.extra == null && sobraMedia != null) setCfg((c) => ({ ...c, extra: sobraMedia.toLocaleString('pt-BR') }));
  }, [sobraMedia, cfg]);

  const set = (campo, v) => setCfg((c) => ({ ...c, [campo]: v }));
  const extra = parseValor(cfg?.extra);
  // Casamento é prioridade: as antecipações começam no mês seguinte à festa
  const mesCasamento = casamento?.data && casamento.diasAte > 0
    ? (Number(casamento.data.slice(0, 4)) - Number(competenciaAtual().slice(0, 4))) * 12 + Number(casamento.data.slice(5, 7)) - Number(competenciaAtual().slice(5, 7))
    : null;
  const casamentoPrimeiro = Boolean(cfg?.casamentoPrimeiro && mesCasamento != null);
  const inicioExtra = casamentoPrimeiro ? mesCasamento + 1 : 1;
  const aporte = casamentoPrimeiro ? 0 : parseValor(cfg?.aporte);
  const reserva = parseValor(cfg?.reserva);

  const dividas = base.map((d) => {
    const manual = cfg?.taxas?.[d.id];
    return { ...d, taxa: manual != null && manual !== '' ? parseValor(manual) / 100 : d.taxaCalculada };
  });
  const plano = useMemo(
    () => (dividas.length ? planoDeQuitacao(dividas, { extraMensal: extra, aporteInicial: aporte, inicioExtra, estrategia: cfg?.estrategia }) : null),
    [JSON.stringify(dividas), extra, aporte, inicioExtra, cfg?.estrategia], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Quanto dá para usar hoje sem a conta cair abaixo da reserva (contando o extra mensal)
  const aporteSeguro = useMemo(() => {
    if (!fluxo?.meses?.length) return null;
    const folga = fluxo.meses.map((m, k) => m.menorSaldo - reserva - extra * k);
    return Math.max(0, Math.floor(Math.min(...folga) / 100) * 100);
  }, [fluxo, reserva, extra]);

  if (!cfg) return <Esqueleto className="h-64 rounded-2xl" />;
  if (!dividas.length) return <Aviso tom="info" titulo="Nenhuma dívida parcelada em aberto">Nada para planejar. 🎉</Aviso>;

  const hoje = competenciaAtual();
  const fim = (m) => nomeCompetencia(somarMeses(hoje, m));
  const mesesComAcao = [...new Set(plano.comPlano.antecipacoes.map((a) => a.mes))].slice(0, 4);
  const passos = mesesComAcao.map((mes) => ({ mes, itens: plano.comPlano.antecipacoes.filter((a) => a.mes === mes) }));
  const maisCara = [...dividas].sort((a, b) => b.taxa - a.taxa)[0];

  return (
    <div className="space-y-4">
      {maisCara.taxa > 0.02 && (
        <Aviso tom="alerta" titulo={`${maisCara.nome} custa ${fmtTaxa(maisCara.taxa)} ao mês (${fmtTaxa(taxaAnual(maisCara.taxa))} ao ano)`}>
          Cada R$ 1.000 antecipado nela deixa de render cerca de {brl(1000 * maisCara.taxa)} de juros por mês. Dinheiro parado na conta quase nunca rende isso.
        </Aviso>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao className="space-y-4 p-4 md:p-5">
          {mesCasamento != null && (
            <Interruptor ligado={Boolean(cfg.casamentoPrimeiro)} aoMudar={(v) => set('casamentoPrimeiro', v)} rotulo="Casamento primeiro"
              descricao={cfg.casamentoPrimeiro ? `Antecipações começam em ${nomeCompetencia(somarMeses(competenciaAtual(), inicioExtra))}` : 'Antecipa desde já'} />
          )}
          {!casamentoPrimeiro && casamento !== undefined && <CampoValor id="aporte" rotulo="Usar do saldo hoje" valor={cfg.aporte} aoMudar={(v) => set('aporte', v)}
            dica={aporteSeguro != null ? (aporteSeguro > 0 ? `Dá para usar até ${brl(aporteSeguro)} sem furar a reserva` : 'Agora não: o saldo já está comprometido com as faturas de dez/jan') : undefined} />}
          {aporteSeguro != null && aporte > aporteSeguro && (
            <p className="-mt-2 text-xs text-amber-600 dark:text-amber-400">Acima disso a conta pode ficar abaixo da reserva em algum momento dos próximos meses.</p>
          )}
          <CampoValor id="extra" rotulo="A mais por mês" valor={cfg.extra ?? ''} aoMudar={(v) => set('extra', v)}
            dica={sobraMedia != null ? `Sua sobra projetada é de ${brl(sobraMedia)}/mês` : undefined} />
          <CampoValor id="reserva" rotulo="Reserva mínima na conta" valor={cfg.reserva} aoMudar={(v) => set('reserva', v)} />
          <div>
            <Rotulo>Ordem</Rotulo>
            <Alternador className="w-full" rotulo="Estratégia" valor={cfg.estrategia} aoMudar={(v) => set('estrategia', v)}
              opcoes={[{ valor: 'avalanche', rotulo: 'Mais caras' }, { valor: 'bolaDeNeve', rotulo: 'Menores' }]} />
            <p className="mt-1.5 text-xs text-zinc-500">
              {cfg.estrategia === 'avalanche'
                ? 'Ataca primeiro a dívida mais cara: é o que mais economiza.'
                : 'Ataca primeiro a menor dívida: vitórias rápidas, parcelas liberadas antes.'}
            </p>
          </div>
        </Cartao>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <Cartao className="bg-marca-600 p-4 text-white dark:bg-marca-700">
              <p className="flex items-center gap-1.5 text-sm text-marca-100"><BsTrophy /> Livre das dívidas em</p>
              <p className="text-2xl font-bold capitalize">{fim(plano.comPlano.meses)}</p>
              <p className="text-xs text-marca-100">{plano.comPlano.meses} {plano.comPlano.meses === 1 ? 'mês' : 'meses'}</p>
            </Cartao>
            <Cartao className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Sem o plano</p>
              <p className="text-xl font-bold capitalize">{fim(plano.semPlano.meses)}</p>
              <p className="text-xs text-zinc-500">{plano.mesesAMenos > 0 ? `${plano.mesesAMenos} meses a mais` : 'mesmo prazo'}</p>
            </Cartao>
            <Cartao className="p-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Você deixa de pagar</p>
              <Valor valor={plano.economia} cor={plano.economia > 0 ? 'auto' : 'neutro'} className="text-xl font-bold" />
              <p className="text-xs text-zinc-500">em juros, comparado a só pagar as parcelas</p>
            </Cartao>
          </div>

          <Cartao className="p-4 md:p-5">
            <TituloSecao>Quanto ainda deve, mês a mês</TituloSecao>
            <GraficoLinha
              pontos={plano.comPlano.serie.map((p) => ({ x: p.mes, y: p.saldo }))}
              rotuloX={(p) => nomeCompetencia(somarMeses(hoje, p.x), { curto: true })}
              rotuloY="Dívida"
              descricao="Saldo devedor total com o plano"
              altura={200}
            />
          </Cartao>
        </div>
      </div>

      {passos.length > 0 && (
        <Cartao className="p-4 md:p-5">
          <TituloSecao><span className="flex items-center gap-2"><BsLightningCharge className="text-marca-500" /> O que fazer</span></TituloSecao>
          <ol className="space-y-3">
            {passos.map((p) => (
              <li key={p.mes} className="flex gap-3">
                <span className="mt-0.5 w-20 shrink-0 text-sm font-semibold capitalize">{p.mes === 0 ? 'Agora' : nomeCompetencia(somarMeses(hoje, p.mes), { curto: true })}</span>
                <ul className="flex-1 space-y-1 text-sm">
                  {p.itens.map((a) => (
                    <li key={a.id}>Antecipar <strong className="num">{brl(a.valor)}</strong> em {a.nome}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-zinc-500">Ao antecipar, peça ao banco para <strong>reduzir o prazo</strong> (abater as últimas parcelas): é o que dá mais desconto de juros. Quando uma dívida acaba, a parcela dela passa a reforçar as antecipações.</p>
        </Cartao>
      )}

      <Cartao className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <caption className="sr-only">Dívidas no plano</caption>
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">Dívida</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Para quitar hoje</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Juros ao mês</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Acaba (plano)</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Acaba (sem plano)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {dividas.map((d) => {
              const com = plano.comPlano.porDivida.find((x) => x.id === d.id);
              const sem = plano.semPlano.porDivida.find((x) => x.id === d.id);
              return (
                <tr key={d.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{d.nome}</p>
                    <p className="text-xs text-zinc-500">{d.faltam}x de {brl(d.parcela)}</p>
                  </td>
                  <td className="px-4 py-2.5 text-right"><Valor valor={d.saldo} cor="neutro" /></td>
                  <td className="px-4 py-2.5 text-right">
                    <label className="sr-only" htmlFor={`taxa-${d.id}`}>Juros ao mês de {d.nome}</label>
                    <span className="inline-flex items-center gap-1">
                      <input id={`taxa-${d.id}`} inputMode="decimal" className="campo num h-8 w-20 py-0.5 text-right text-sm"
                        value={cfg.taxas[d.id] ?? (d.taxaCalculada * 100).toFixed(2).replace('.', ',')}
                        onChange={(e) => setCfg((c) => ({ ...c, taxas: { ...c.taxas, [d.id]: e.target.value.replace(/[^\d,.]/g, '') } }))} />
                      <span className="text-zinc-500">%</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium capitalize">{com?.quitadaEm === 0 ? 'Agora' : fim(com?.quitadaEm ?? 0)}</td>
                  <td className="px-4 py-2.5 text-right capitalize text-zinc-500">{fim(sem?.quitadaEm ?? 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="px-4 py-2 text-xs text-zinc-500">
          Os juros vêm da diferença entre o que falta em parcelas e o valor para quitar hoje (aba Pagamentos, coluna VALOR QUITAÇÃO). Pode corrigir à mão se o banco informar outra taxa.
          {dividas.some((d) => d.taxa === 0) && <> <Selo className="ml-1">0%</Selo> = sem desconto para quitar antes, então antecipar não economiza juros.</>}
        </p>
      </Cartao>
    </div>
  );
}
