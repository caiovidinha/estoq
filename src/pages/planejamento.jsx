import Link from 'next/link';
import { useRouter } from 'next/router';
import { useMemo, useState } from 'react';
import { BsTrash3, BsPlusLg } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, Alternador, SeletorMes, Esqueleto, ErroCarga, Aviso, Selo, Rotulo, Vazio,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import Folha from '@/components/ui/Folha';
import { GraficoLinha } from '@/components/ui/Graficos';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useApi, qs, enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import {
  brl, pct, competenciaAtual, nomeCompetencia, dataCurta, hojeISO, partesISO, parseValor,
} from '@/lib/format';

const ABAS = [
  { valor: 'mes', rotulo: 'Mês' },
  { valor: 'horizonte', rotulo: 'Horizonte' },
  { valor: 'orcamento', rotulo: 'Orçamento diário' },
];

const GRUPOS = [
  { chave: 'receitas', rotulo: 'Receitas', ajuda: 'Tudo que entra na conta' },
  { chave: 'fixas', rotulo: 'Contas fixas', ajuda: 'Despesas marcadas como fixas' },
  { chave: 'diarios', rotulo: 'Dia a dia', ajuda: 'Gastos variáveis; dias futuros usam a previsão diária' },
  { chave: 'cartao', rotulo: 'Faturas', ajuda: 'Pagamentos de cartão' },
  { chave: 'economias', rotulo: 'Investido', ajuda: 'Categoria Investimentos' },
];

function Kpi({ rotulo, valor, ajuda, children }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2.5 dark:bg-zinc-800/50" title={ajuda}>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{rotulo}</p>
      <Valor valor={valor} cor="neutro" className="text-base font-semibold" />
      {children}
    </div>
  );
}

function DiaSelecionado({ data, aoFechar }) {
  const { abrirDetalhe } = useLancamentos();
  const { data: r } = useApi(data ? `/api/lancamentos${qs({ fonte: 'conta', de: data, ate: data, limite: 100 })}` : null);
  return (
    <Folha aberta={Boolean(data)} aoFechar={aoFechar} titulo={data ? `Conta · ${dataCurta(data)}` : ''}>
      {!r && <Esqueleto className="h-24" />}
      {r && (r.itens.length
        ? <ul className="-mx-2">{r.itens.map((l) => <ItemLancamento key={l.id} l={l} mostrarData={false} aoAbrir={(x) => { aoFechar(); abrirDetalhe(x); }} />)}</ul>
        : <Vazio titulo="Nenhum lançamento na conta neste dia" />)}
    </Folha>
  );
}

function AbaMes({ diario }) {
  const [comp, setComp] = useState(competenciaAtual());
  const [dia, setDia] = useState(null);
  const { data, error, mutate } = useApi(`/api/fluxo${qs({ mes: comp, diario })}`);
  const hoje = hojeISO();
  const iHoje = data ? data.dias.findIndex((d) => d.data >= hoje) : -1;
  const menor = data?.dias.reduce((m, d) => (d.saldo < m.saldo ? d : m), data.dias[0]);

  return (
    <div className="space-y-4">
      <div className="flex justify-center md:justify-start"><SeletorMes competencia={comp} aoMudar={setComp} /></div>
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {!data && !error && <Esqueleto className="h-72 w-full rounded-2xl" />}
      {data && (
        <>
          <Cartao className="p-4 md:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Saldo no fim do mês{data.dias.at(-1).futuro ? ' (projetado)' : ''}</p>
                <Valor valor={data.dias.at(-1).saldo} cor="neutro" className="text-2xl font-bold" />
              </div>
              {menor && menor.saldo < data.dias.at(-1).saldo && (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Menor saldo: <Valor valor={menor.saldo} cor={menor.saldo < 0 ? 'auto' : 'neutro'} className="font-semibold" /> em {dataCurta(menor.data)}
                </p>
              )}
            </div>
            <GraficoLinha
              pontos={data.dias.map((d) => ({ x: d.data, y: d.saldo }))}
              rotuloX={(p) => dataCurta(p.x)}
              corte={iHoje > 0 ? iHoje : iHoje === 0 ? 0 : null}
              descricao={`Saldo diário da conta em ${nomeCompetencia(comp)}`}
            />
            <p className="mt-1 text-xs text-zinc-500">Linha contínua: saldo real. Tracejada: projeção com contas pendentes e {brl(diario ?? data.diarioAlvo)}/dia de gasto previsto.</p>
          </Cartao>

          <Cartao className="p-4 md:p-5">
            <TituloSecao>Resumo do mês</TituloSecao>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {GRUPOS.map((g) => <Kpi key={g.chave} rotulo={g.rotulo} valor={data[g.chave]} ajuda={g.ajuda} />)}
              <Kpi rotulo="Sobra" valor={data.sobra} ajuda="Receitas − contas fixas − dia a dia − faturas − investido">
                {data.receitas > 0 && <p className="text-xs text-zinc-500">poupou {pct(data.taxaPoupanca)} da renda</p>}
              </Kpi>
            </div>
            {data.diasDecorridos > 0 && (
              <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                Gasto médio no dia a dia: <strong className="num text-zinc-800 dark:text-zinc-200">{brl(data.diarioMedio)}</strong> por dia
                {' '}(meta {brl(data.diarioAlvo)}){data.diarioMedio > data.diarioAlvo && data.diarioAlvo > 0 && <Selo tom="ambar" className="ml-2">acima da meta</Selo>}
              </p>
            )}
          </Cartao>

          <Cartao className="overflow-hidden">
            <table className="w-full table-fixed text-xs sm:text-sm">
              <caption className="sr-only">Movimentação diária da conta</caption>
              <colgroup><col className="w-[4.5rem] sm:w-28" /><col /><col /><col /></colgroup>
              <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-2 py-2 text-left font-medium sm:px-3">Dia</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">Entrou</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">Saiu</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {data.dias.map((d) => {
                  const saiu = d.fixas + d.diarios + d.cartao + d.economias;
                  const ehHoje = d.data === hoje;
                  return (
                    <tr key={d.data} onClick={() => d.itens && setDia(d.data)}
                      className={`${d.itens ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40' : ''} ${ehHoje ? 'bg-marca-50/70 dark:bg-marca-950/40' : ''} ${d.futuro ? 'text-zinc-500 dark:text-zinc-400' : ''}`}>
                      <td className="px-2 py-2 sm:px-3">
                        <span className="num font-medium">{partesISO(d.data).dia}</span>
                        {ehHoje && <Selo tom="marca" className="ml-1.5">hoje</Selo>}
                        {d.itens > 0 && !ehHoje && <span className="ml-1.5 text-zinc-400" aria-label={`${d.itens} lançamentos`}>•</span>}
                      </td>
                      <td className="px-2 py-2 text-right sm:px-3">{d.receitas ? <Valor valor={d.receitas} /> : <span className="text-zinc-300 dark:text-zinc-700">—</span>}</td>
                      <td className="px-2 py-2 text-right sm:px-3">
                        {saiu ? <Valor valor={-saiu} cor="neutro" className={d.diarioPrevisto ? 'italic' : ''} /> : <span className="text-zinc-300 dark:text-zinc-700">—</span>}
                      </td>
                      <td className={`num px-2 py-2 text-right font-medium sm:px-3 ${d.saldo < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{brl(d.saldo)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-zinc-500">Em itálico: previsão de gasto diário. Toque num dia com lançamentos para ver o que entrou e saiu.</p>
          </Cartao>
          <DiaSelecionado data={dia} aoFechar={() => setDia(null)} />
        </>
      )}
    </div>
  );
}

function AbaHorizonte({ diario }) {
  const { data, error, mutate } = useApi(`/api/fluxo${qs({ horizonte: 1, meses: 9, diario })}`);
  const hoje = hojeISO();
  const pontos = useMemo(() => (data?.meses || []).flatMap((m) => m.dias).map((d) => ({ x: d.data, y: d.saldo })), [data]);
  const iHoje = pontos.findIndex((p) => p.x >= hoje);
  const planilha = Object.fromEntries((data?.projecaoPlanilha || []).map((p) => [p.competencia, p]));
  const negativo = data?.meses.find((m) => m.menorSaldo < 0);

  if (error) return <ErroCarga erro={error} tentar={() => mutate()} />;
  if (!data) return <Esqueleto className="h-72 w-full rounded-2xl" />;
  return (
    <div className="space-y-4">
      {negativo && (
        <Aviso tom="alerta" titulo={`O saldo fica negativo em ${dataCurta(negativo.diaMenorSaldo, { anoRef: Number(hoje.slice(0, 4)) })}`}>
          Pela projeção chega a {brl(negativo.menorSaldo)}. Vale rever gastos ou antecipar receitas.
        </Aviso>
      )}
      <Cartao className="p-4 md:p-5">
        <TituloSecao>Saldo projetado · próximos 9 meses</TituloSecao>
        <GraficoLinha pontos={pontos} rotuloX={(p) => dataCurta(p.x, { anoRef: Number(hoje.slice(0, 4)) })} corte={iHoje >= 0 ? iHoje : null} altura={240}
          descricao="Saldo da conta projetado dia a dia para os próximos 9 meses" />
      </Cartao>
      <Cartao className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <caption className="sr-only">Projeção por mês</caption>
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-4 py-2 text-left font-medium">Mês</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Resultado</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Menor saldo</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Saldo final</th>
              <th scope="col" className="px-4 py-2 text-right font-medium" title="Coluna Saldo da aba Mensal">Planilha</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {data.meses.map((m) => (
              <tr key={m.competencia}>
                <td className="px-4 py-2.5 font-medium capitalize">{nomeCompetencia(m.competencia)}</td>
                <td className="px-4 py-2.5 text-right"><Valor valor={m.resultado} sinal /></td>
                <td className="px-4 py-2.5 text-right"><Valor valor={m.menorSaldo} cor={m.menorSaldo < 0 ? 'auto' : 'neutro'} /></td>
                <td className="px-4 py-2.5 text-right font-semibold"><Valor valor={m.saldoFinal} cor={m.saldoFinal < 0 ? 'auto' : 'neutro'} /></td>
                <td className="px-4 py-2.5 text-right text-zinc-500">{planilha[m.competencia] ? brl(planilha[m.competencia].saldoProjetado) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
      <p className="text-xs text-zinc-500">
        A projeção usa as contas pendentes lançadas na conta (salários, contas fixas, faturas) e a previsão de gasto diário.
        Contas atrasadas entram como se acontecessem hoje.
      </p>
    </div>
  );
}

function AbaOrcamento() {
  const { avisar } = useToast();
  const { data, error, mutate } = useApi('/api/diario');
  const [editando, setEditando] = useState({});
  const [nova, setNova] = useState({ categoria: '', previsto: '' });
  const [ocupado, setOcupado] = useState(null);

  async function acao(chave, fn, msg) {
    setOcupado(chave);
    try { await fn(); avisar(msg); } catch (e) { avisar(e.message, { tom: 'erro' }); } finally { setOcupado(null); }
  }

  if (error) return <ErroCarga erro={error} tentar={() => mutate()} />;
  if (!data) return <Esqueleto className="h-60 w-full rounded-2xl" />;
  return (
    <div className="space-y-4">
      <Cartao className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Previsão de gasto do dia a dia</p>
          <p className="text-2xl font-bold"><span className="num">{brl(data.alvo)}</span><span className="text-base font-medium text-zinc-500"> /dia</span></p>
        </div>
        <p className="text-sm text-zinc-500"><Valor valor={data.totalPrevisto} cor="neutro" className="font-semibold text-zinc-800 dark:text-zinc-200" /> por mês</p>
      </Cartao>
      <Cartao className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {data.previsao.map((p) => {
          const v = editando[p.linha];
          const acima = p.medio > p.previsto;
          return (
            <div key={p.linha} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.categoria}</p>
                <p className="text-xs text-zinc-500">Média paga por mês: <span className="num">{brl(p.medio)}</span>{acima && <Selo tom="ambar" className="ml-2">acima do previsto</Selo>}</p>
              </div>
              <label className="sr-only" htmlFor={`prev-${p.linha}`}>Previsto para {p.categoria}</label>
              <div className="relative w-32">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">R$</span>
                <input id={`prev-${p.linha}`} inputMode="decimal" className="campo num h-9 py-1 pl-9 text-right text-sm"
                  value={v ?? String(p.previsto).replace('.', ',')}
                  onChange={(e) => setEditando((x) => ({ ...x, [p.linha]: e.target.value }))} />
              </div>
              {v != null && parseValor(v) !== p.previsto && (
                <Botao tamanho="p" carregando={ocupado === `s${p.linha}`}
                  onClick={() => acao(`s${p.linha}`, async () => { await enviar('/api/diario', 'PUT', { linha: p.linha, previsto: parseValor(v) }); setEditando((x) => ({ ...x, [p.linha]: undefined })); }, 'Previsão atualizada')}>
                  Salvar
                </Botao>
              )}
              <Botao variante="fantasma" tamanho="iconeP" aria-label={`Tirar ${p.categoria} do orçamento`} carregando={ocupado === `d${p.linha}`}
                onClick={() => acao(`d${p.linha}`, () => enviar('/api/diario', 'DELETE', { linha: p.linha }), `${p.categoria} removida`)}>
                <BsTrash3 className="h-4 w-4" />
              </Botao>
            </div>
          );
        })}
        <form className="flex flex-wrap items-end gap-3 px-4 py-3" onSubmit={(e) => {
          e.preventDefault();
          acao('nova', async () => { await enviar('/api/diario', 'POST', { categoria: nova.categoria, previsto: parseValor(nova.previsto) }); setNova({ categoria: '', previsto: '' }); }, 'Categoria incluída');
        }}>
          <div className="min-w-[10rem] flex-1">
            <Rotulo htmlFor="nova-cat">Incluir categoria</Rotulo>
            <select id="nova-cat" className="campo h-9 py-1 text-sm" value={nova.categoria} onChange={(e) => setNova((x) => ({ ...x, categoria: e.target.value }))} required>
              <option value="">Escolha…</option>
              {data.disponiveis.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="w-32">
            <Rotulo htmlFor="nova-val">Por mês</Rotulo>
            <input id="nova-val" inputMode="decimal" className="campo num h-9 py-1 text-right text-sm" placeholder="0,00" value={nova.previsto}
              onChange={(e) => setNova((x) => ({ ...x, previsto: e.target.value }))} required />
          </div>
          <Botao type="submit" tamanho="m" className="h-9" carregando={ocupado === 'nova'}><BsPlusLg /> Incluir</Botao>
        </form>
      </Cartao>
      <p className="text-xs text-zinc-500">Esses valores ficam na aba Diário da planilha. A previsão diária (total ÷ 30) alimenta as projeções.</p>
    </div>
  );
}

export default function Planejamento() {
  const router = useRouter();
  const aba = ABAS.some((a) => a.valor === router.query.aba) ? router.query.aba : 'mes';
  const [simular, setSimular] = useState('');
  const diario = simular === '' ? undefined : parseValor(simular);
  const { data: resumo } = useApi('/api/resumo');
  const atrasados = resumo?.atrasados;

  return (
    <Estrutura titulo="Planejamento" subtitulo="Para onde o saldo da conta está indo">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Alternador rotulo="Visão" opcoes={ABAS} valor={aba} aoMudar={(v) => router.replace({ query: { aba: v } }, undefined, { shallow: true })} />
        {aba !== 'orcamento' && (
          <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            Simular gasto/dia
            <span className="relative w-28">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">R$</span>
              <input inputMode="decimal" value={simular} onChange={(e) => setSimular(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="meta" className="campo num h-9 py-1 pl-9 text-right text-sm" />
            </span>
          </label>
        )}
      </div>
      {aba !== 'orcamento' && atrasados?.qtd > 0 && (
        <Aviso tom="alerta" className="mb-4" titulo={`${atrasados.qtd} contas atrasadas entram como se fossem hoje`}
          acao={<Link href="/agenda" className="text-sm font-semibold hover:underline">Pôr em dia →</Link>}>
          Somam {brl(atrasados.entradas)} a receber e {brl(-atrasados.saidas)} a pagar. Marque o que já aconteceu para a projeção ficar real.
        </Aviso>
      )}
      {aba === 'mes' && <AbaMes diario={diario} />}
      {aba === 'horizonte' && <AbaHorizonte diario={diario} />}
      {aba === 'orcamento' && <AbaOrcamento />}
    </Estrutura>
  );
}
