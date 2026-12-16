import { useEffect, useMemo, useState } from 'react';
import { BsHeartFill, BsPlusLg, BsPencil, BsCashCoin, BsCheckCircleFill } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, Alternador, BarraProgresso, Esqueleto, ErroCarga, Aviso, Selo, Rotulo, Interruptor,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import Folha from '@/components/ui/Folha';
import { useApi, enviar } from '@/lib/cliente';
import { useConfig } from '@/hooks/useConfig';
import { useToast } from '@/components/ui/Toast';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { montarPlano, somarMesesData, FORMAS } from '@/lib/casamento';
import {
  brl, pct, parseValor, hojeISO, dataCurta, partesISO, MESES, somarMeses, nomeCompetencia,
} from '@/lib/format';

const TOM_STATUS = { Fechado: 'verde', 'Orçamento': 'ambar', 'A definir': 'neutro' };
const ORDEM_STATUS = { Fechado: 0, 'Orçamento': 1, 'A definir': 2 };
const CHAVE_RESERVA = 'cashflow:reserva';

function dataPorExtenso(iso) {
  const { ano, mes, dia } = partesISO(iso);
  return `${dia} de ${MESES[mes - 1].toLowerCase()} de ${ano}`;
}

function CampoDinheiro({ id, rotulo, valor, aoMudar, autoFoco }) {
  return (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">R$</span>
        <input id={id} data-autofoco={autoFoco || undefined} inputMode="decimal" value={valor} onChange={(e) => aoMudar(e.target.value.replace(/[^\d,.]/g, ''))} className="campo num pl-10" />
      </div>
    </div>
  );
}

function SeletorConta({ id, rotulo, valor, aoMudar, opcoes }) {
  return (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <select id={id} className="campo" value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {opcoes.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

function CampoData({ id, rotulo, valor, aoMudar }) {
  return (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <input id={id} type="date" className="campo" value={valor} onChange={(e) => e.target.value && aoMudar(e.target.value)} />
    </div>
  );
}

const virgula = (n) => String(n).replace('.', ',');

function FormPlano({ item, aoFechar }) {
  const { contas, cartoes } = useConfig();
  const { avisar } = useToast();
  const hoje = hojeISO();
  const nomesCartoes = cartoes.map((c) => c.nome);
  const falta = Math.max(0, item.falta);
  const [temEntrada, setTemEntrada] = useState(false);
  const [entrada, setEntrada] = useState({ valor: '', data: hoje, conta: contas[0] || '', paga: true });
  const [rest, setRest] = useState({
    forma: 'pix', parcelas: 1, data: item.prazo && item.prazo > hoje ? item.prazo : hoje,
    conta: contas[0] || '', cartao: nomesCartoes[0] || '', fatura: '', primeiraPaga: false,
  });
  const [restTxt, setRestTxt] = useState(falta ? virgula(falta) : '');
  const [restManual, setRestManual] = useState(false);
  const [erroMsg, setErroMsg] = useState('');
  const [enviando, setEnviando] = useState(false);
  const setE = (k, v) => setEntrada((x) => ({ ...x, [k]: v }));
  const setR = (k, v) => setRest((x) => ({ ...x, [k]: v }));

  // Enquanto não for editado à mão, o restante acompanha: falta − entrada
  const valorEntrada = temEntrada ? parseValor(entrada.valor) : 0;
  useEffect(() => {
    if (!restManual) setRestTxt(virgula(Math.max(0, Math.round((falta - valorEntrada) * 100) / 100)));
  }, [valorEntrada, falta, restManual]);
  useEffect(() => {
    if (!contas.includes(entrada.conta)) setE('conta', contas[0] || '');
    if (!contas.includes(rest.conta)) setR('conta', contas[0] || '');
    if (!nomesCartoes.includes(rest.cartao)) setR('cartao', nomesCartoes[0] || '');
  }, [contas, cartoes]); // eslint-disable-line react-hooks/exhaustive-deps

  const faturas = Array.from({ length: 4 }, (_, i) => somarMeses(rest.data.slice(0, 7), i));
  const corpo = {
    entrada: temEntrada ? { ...entrada, valor: valorEntrada } : null,
    restante: {
      ...rest, valor: parseValor(restTxt), conta: rest.forma === 'cartao' ? rest.cartao : rest.conta,
      fatura: rest.forma === 'cartao' ? (rest.fatura || faturas[0]) : undefined,
    },
  };
  const plano = montarPlano(corpo, hoje);
  const diferenca = Math.round((plano.total - falta) * 100) / 100;
  const maxParcelas = rest.forma === 'cartao' ? 12 : 24;

  async function salvar(e) {
    e.preventDefault();
    if (plano.erro) { setErroMsg(plano.erro); return; }
    setErroMsg('');
    setEnviando(true);
    try {
      await enviar('/api/casamento/pagamento', 'POST', { linha: item.linha, item: item.item, ...corpo });
      avisar(plano.pagamentos.length > 1 ? `${plano.pagamentos.length} pagamentos lançados` : 'Pagamento lançado');
      aoFechar();
    } catch (err) {
      setErroMsg(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      <p className="text-sm text-zinc-500">
        Falta <Valor valor={falta} cor="neutro" className="font-semibold text-zinc-800 dark:text-zinc-200" /> de <Valor valor={item.valor} cor="neutro" />
        {item.agendado > 0 && <> ({brl(item.agendado)} já agendado)</>}.
      </p>

      <section className="space-y-3">
        <Interruptor ligado={temEntrada} aoMudar={(v) => { setTemEntrada(v); if (v && rest.data <= entrada.data) setRest((x) => ({ ...x, data: somarMesesData(entrada.data, 1), primeiraPaga: false })); }} rotulo="Tem entrada" descricao="Um valor pago antes do restante" />
        {temEntrada && (
          <div className="space-y-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="grid grid-cols-2 gap-3">
              <CampoDinheiro id="ent-valor" rotulo="Valor da entrada" valor={entrada.valor} aoMudar={(v) => setE('valor', v)} autoFoco />
              <CampoData id="ent-data" rotulo="Data" valor={entrada.data} aoMudar={(v) => setEntrada((x) => ({ ...x, data: v, paga: v <= hoje }))} />
            </div>
            <SeletorConta id="ent-conta" rotulo="Conta" valor={entrada.conta} aoMudar={(v) => setE('conta', v)} opcoes={contas} />
            {entrada.data <= hoje
              ? <Interruptor ligado={entrada.paga} aoMudar={(v) => setE('paga', v)} rotulo="Entrada já paga" descricao={entrada.paga ? 'Conta como pago' : 'Fica como pendente'} />
              : <p className="text-xs text-zinc-500">Fica agendada para {dataCurta(entrada.data, { anoRef: 0 })} e entra na projeção do saldo.</p>}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">{temEntrada ? 'Restante' : 'Pagamento'}</h3>
        <Alternador className="w-full" rotulo="Forma" valor={rest.forma}
          aoMudar={(v) => setRest((x) => ({ ...x, forma: v, parcelas: Math.min(x.parcelas, v === 'cartao' ? 12 : 24) }))}
          opcoes={Object.entries(FORMAS).map(([valor, rotulo]) => ({ valor, rotulo }))} />
        <div className="grid grid-cols-2 gap-3">
          <CampoDinheiro id="rest-valor" rotulo={temEntrada ? 'Valor restante' : 'Valor'} valor={restTxt}
            aoMudar={(v) => { setRestManual(true); setRestTxt(v); }} autoFoco={!temEntrada} />
          <div>
            <Rotulo htmlFor="rest-parc">Parcelas</Rotulo>
            <select id="rest-parc" className="campo" value={rest.parcelas} onChange={(e) => setR('parcelas', Number(e.target.value))}>
              {Array.from({ length: maxParcelas }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n === 1 ? 'À vista' : `${n}x de ${brl(parseValor(restTxt) / n)}`}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <CampoData id="rest-data" rotulo={rest.forma === 'cartao' ? 'Data da compra' : rest.parcelas > 1 ? '1ª parcela' : 'Data'}
            valor={rest.data} aoMudar={(v) => setRest((x) => ({ ...x, data: v, fatura: '', primeiraPaga: x.primeiraPaga && v <= hoje }))} />
          {rest.forma === 'cartao'
            ? <SeletorConta id="rest-cartao" rotulo="Cartão" valor={rest.cartao} aoMudar={(v) => setR('cartao', v)} opcoes={nomesCartoes} />
            : <SeletorConta id="rest-conta" rotulo="Conta" valor={rest.conta} aoMudar={(v) => setR('conta', v)} opcoes={contas} />}
        </div>
        {rest.forma === 'cartao' && (
          <div>
            <Rotulo htmlFor="rest-fatura" dica="onde cai a 1ª parcela">Fatura</Rotulo>
            <select id="rest-fatura" className="campo capitalize" value={rest.fatura || faturas[0]} onChange={(e) => setR('fatura', e.target.value)}>
              {faturas.map((c) => <option key={c} value={c}>{nomeCompetencia(c)}</option>)}
            </select>
          </div>
        )}
        {rest.forma === 'pix' && rest.data <= hoje && (
          <Interruptor ligado={rest.primeiraPaga} aoMudar={(v) => setR('primeiraPaga', v)}
            rotulo={rest.parcelas > 1 ? '1ª parcela já paga' : 'Já paguei'} descricao={rest.primeiraPaga ? 'Conta como pago' : 'Fica como pendente'} />
        )}
      </section>

      {plano.pagamentos.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Como fica</h3>
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
            {plano.pagamentos.map((p) => (
              <li key={p.rotulo + p.data + (p.fatura || '')} className="flex items-center gap-2 px-3 py-2">
                <span className="w-12 shrink-0 text-xs capitalize text-zinc-500">{p.fonte === 'credito' ? nomeCompetencia(p.fatura, { curto: true, semAno: true }) : dataCurta(p.data, { anoRef: 0 })}</span>
                <span className="min-w-0 flex-1 truncate">{p.rotulo}</span>
                <Valor valor={p.valor} cor="neutro" className="shrink-0 font-medium" />
                <Selo tom={p.efetivado ? 'verde' : p.fonte === 'credito' ? 'neutro' : 'ambar'}>{p.efetivado ? 'Pago' : p.fonte === 'credito' ? 'Fatura' : 'Agendado'}</Selo>
              </li>
            ))}
          </ul>
          <p className={`mt-2 text-xs ${diferenca !== 0 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500'}`}>
            Total do plano {brl(plano.total)}
            {diferenca > 0 && ` · ${brl(diferenca)} acima do que falta`}
            {diferenca < 0 && ` · ainda faltariam ${brl(-diferenca)}`}
          </p>
        </section>
      )}

      {erroMsg && <Aviso tom="erro">{erroMsg}</Aviso>}
      <Botao type="submit" tamanho="g" className="w-full" carregando={enviando} disabled={Boolean(plano.erro)}>
        {plano.pagamentos.length > 1 ? `Lançar ${plano.pagamentos.length} pagamentos` : 'Lançar pagamento'}
      </Botao>
    </form>
  );
}

function DetalheItem({ item, aoPlanejar, aoEditar, aoFecharPainel }) {
  const { abrirDetalhe, efetivar } = useLancamentos();
  const hoje = hojeISO();
  const caixas = [
    ['Valor total', item.valor],
    item.pagoAntes > 0 && ['Pago antes do app', item.pagoAntes],
    ['Pago', item.pago],
    item.agendado > 0 && ['Agendado', item.agendado],
    ['Falta', item.falta],
  ].filter(Boolean);
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-2 text-sm">
        {caixas.map(([r, v]) => (
          <div key={r} className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
            <dt className="text-xs text-zinc-500">{r}</dt>
            <dd><Valor valor={v} cor="neutro" className="font-semibold" /></dd>
          </div>
        ))}
      </dl>
      {item.pagoAntes > 0 && (
        <p className="text-xs text-zinc-500">
          “Pago antes do app” veio da planilha e não tem lançamento. Se não foi pago, corrija em{' '}
          <button type="button" className="font-medium text-marca-600 underline dark:text-marca-400" onClick={aoEditar}>Editar item</button>.
        </p>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold">Pagamentos</h3>
        {item.pagamentos.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum pagamento lançado ainda.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {item.pagamentos.map((l) => {
              const resto = (l.detalhes || '').replace(/^casamento:\s*/i, '').slice(item.item.length).replace(/^\s*—\s*/, '').trim();
              const rotulo = resto ? resto.replace(/^\((\d+)\/(\d+)\)$/, 'Parcela $1/$2') : 'Pagamento';
              const atrasado = !l.efetivado && l.fonte === 'conta' && l.data < hoje;
              return (
                <li key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => { aoFecharPainel(); abrirDetalhe(l); }}>
                    <span className="w-12 shrink-0 text-xs text-zinc-500">{dataCurta(l.data, { anoRef: 0 })}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate first-letter:uppercase">{rotulo}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {l.fonte === 'credito' ? `${l.conta} · fatura ${nomeCompetencia(l.competencia, { curto: true })}` : l.conta}
                      </span>
                    </span>
                    <Valor valor={Math.abs(l.valor)} cor="neutro" className="shrink-0 font-medium" />
                  </button>
                  {l.fonte === 'credito'
                    ? <Selo tom="neutro">Cartão</Selo>
                    : l.efetivado
                      ? <Selo tom="verde">Pago</Selo>
                      : <Botao tamanho="p" variante={atrasado ? 'primario' : 'contorno'} onClick={() => efetivar(l)}>{atrasado ? 'Atrasado' : 'Pagar'}</Botao>}
                </li>
              );
            })}
          </ul>
        )}
        {item.pagamentos.length > 0 && <p className="mt-2 text-xs text-zinc-500">Toque num pagamento para mudar valor, data ou excluir.</p>}
      </section>
      <div className="grid grid-cols-2 gap-3">
        <Botao variante="secundario" onClick={aoEditar}><BsPencil /> Editar item</Botao>
        {item.nosso && <Botao onClick={aoPlanejar}><BsCashCoin /> Pagamento</Botao>}
      </div>
    </div>
  );
}

function FormItem({ item, aoFechar }) {
  const { avisar } = useToast();
  const novo = !item;
  const [f, setF] = useState({
    item: item?.item || '',
    fornecedor: item?.fornecedor || '',
    valor: item ? String(item.valor).replace('.', ',') : '',
    pagoAntes: item?.pagoAntes ? String(item.pagoAntes).replace('.', ',') : '',
    status: item?.status || 'Orçamento',
    quemPaga: item?.quemPaga || 'Nós',
    prazo: item?.prazo || '',
    observacoes: item?.observacoes || '',
  });
  const [erroMsg, setErroMsg] = useState('');
  const [enviando, setEnviando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function salvar(e) {
    e.preventDefault();
    setEnviando(true);
    setErroMsg('');
    try {
      const corpo = { ...f, valor: parseValor(f.valor), pagoAntes: parseValor(f.pagoAntes) || 0 };
      if (novo) await enviar('/api/casamento', 'POST', corpo);
      else await enviar('/api/casamento', 'PATCH', { ...corpo, linha: item.linha, item: item.item });
      avisar(novo ? 'Item incluído' : 'Item atualizado');
      aoFechar();
    } catch (err) {
      setErroMsg(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      {novo && (
        <div>
          <Rotulo htmlFor="nome-item">Item</Rotulo>
          <input id="nome-item" data-autofoco className="campo" value={f.item} onChange={(e) => set('item', e.target.value)} placeholder="Ex.: Convites" required />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Rotulo htmlFor="forn">Fornecedor</Rotulo>
          <input id="forn" className="campo" value={f.fornecedor} onChange={(e) => set('fornecedor', e.target.value)} />
        </div>
        <CampoDinheiro id="val-item" rotulo="Valor total" valor={f.valor} aoMudar={(v) => set('valor', v)} />
      </div>
      <div>
        <CampoDinheiro id="pago-antes" rotulo="Pago antes do app" valor={f.pagoAntes} aoMudar={(v) => set('pagoAntes', v)} />
        <p className="mt-1 text-xs text-zinc-500">Só o que foi pago sem lançamento no app. Os pagamentos lançados somam sozinhos.</p>
      </div>
      <div>
        <Rotulo>Status</Rotulo>
        <Alternador className="w-full" rotulo="Status" valor={f.status} aoMudar={(v) => set('status', v)}
          opcoes={['A definir', 'Orçamento', 'Fechado'].map((v) => ({ valor: v, rotulo: v }))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Rotulo htmlFor="quem">Quem paga</Rotulo>
          <input id="quem" className="campo" list="quem-lista" value={f.quemPaga} onChange={(e) => set('quemPaga', e.target.value)} />
          <datalist id="quem-lista"><option value="Nós" /><option value="Eliezer" /><option value="Helena" /></datalist>
        </div>
        <div>
          <Rotulo htmlFor="prazo">Prazo para pagar</Rotulo>
          <input id="prazo" type="date" className="campo" value={f.prazo} onChange={(e) => set('prazo', e.target.value)} />
        </div>
      </div>
      <div>
        <Rotulo htmlFor="obs">Observações</Rotulo>
        <input id="obs" className="campo" value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} />
      </div>
      {erroMsg && <Aviso tom="erro">{erroMsg}</Aviso>}
      <Botao type="submit" tamanho="g" className="w-full" carregando={enviando}>{novo ? 'Incluir item' : 'Salvar'}</Botao>
    </form>
  );
}

export default function Casamento() {
  const [reservaTxt, setReservaTxt] = useState('2.000');
  useEffect(() => { const r = localStorage.getItem(CHAVE_RESERVA); if (r) setReservaTxt(r); }, []);
  useEffect(() => { localStorage.setItem(CHAVE_RESERVA, reservaTxt); }, [reservaTxt]);
  const reserva = parseValor(reservaTxt);
  const { data, error, mutate } = useApi(`/api/casamento?reserva=${reserva}`);
  const [painel, setPainel] = useState(null); // { tipo: 'pagar'|'editar'|'novo', item }
  const [filtro, setFiltro] = useState('nossos');
  const { planilha } = useConfig();
  const { abrirDetalhe } = useLancamentos();

  const itens = useMemo(() => (data?.itens || [])
    .filter((i) => (filtro === 'nossos' ? i.nosso : !i.nosso))
    .sort((a, b) => (a.falta <= 0) - (b.falta <= 0) || ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status] || b.falta - a.falta), [data, filtro]);

  const v = data?.viabilidade;
  // O painel guarda só a linha: o item vem sempre dos dados mais recentes
  const itemAberto = painel?.linha ? data?.itens?.find((i) => i.linha === painel.linha) : null;
  const titulo = painel?.tipo === 'novo' ? 'Novo item' : painel?.tipo === 'pagar' ? `Pagamento · ${itemAberto?.item || ''}` : itemAberto?.item;

  return (
    <Estrutura titulo="Casamento" subtitulo={data?.data ? dataPorExtenso(data.data) : ' '}
      acoes={<Botao tamanho="p" variante="secundario" onClick={() => setPainel({ tipo: 'novo' })}><BsPlusLg /> Item</Botao>}>
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {!data && !error && <Esqueleto className="h-48 rounded-2xl" />}
      {data?.formatoInvalido && (
        <Aviso tom="erro" titulo="A aba Casamento desta planilha está no formato antigo">
          O app está conectado à planilha <strong>{planilha?.titulo || '…'}</strong>. Confira em Ajustes se é a planilha certa
          (a nova é a “Controle Financeiro V2”) e, na Vercel, se GOOGLE_SHEETS_ID aponta para ela e se houve um novo deploy.
        </Aviso>
      )}
      {data && !data.formatoInvalido && (
        <div className="space-y-4">
          <Cartao className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-6 bg-gradient-to-br from-rose-50 to-marca-50 p-5 dark:from-rose-950/40 dark:to-marca-950/40">
              <div className="flex items-center gap-3">
                <BsHeartFill className="h-8 w-8 text-rose-500" aria-hidden="true" />
                <div>
                  <p className="num text-4xl font-bold tracking-tight">{data.diasAte}</p>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">dias para o casamento</p>
                </div>
              </div>
              <div className="min-w-[14rem] flex-1">
                <div className="mb-1.5 flex justify-between text-sm">
                  <span>Pago <Valor valor={data.totais.pago} cor="neutro" className="font-semibold" /></span>
                  <span className="text-zinc-500">{pct(data.progresso)} de <Valor valor={data.totais.total} cor="neutro" /></span>
                </div>
                <BarraProgresso fracao={data.progresso} className="h-3" />
                <p className="mt-1.5 text-xs text-zinc-500">
                  {data.totais.agendado > 0 && <><Valor valor={data.totais.agendado} cor="neutro" /> agendado · </>}
                  falta <Valor valor={data.totais.falta} cor="neutro" className="font-semibold" /> · <Valor valor={data.totais.outros} cor="neutro" /> pagos pela família
                </p>
              </div>
            </div>
          </Cartao>

          {v && (
            <Aviso
              tom={v.folga >= 0 ? 'info' : 'alerta'}
              titulo={v.folga >= 0
                ? `O dinheiro chega: sobram ${brl(v.folga)} na véspera`
                : `Faltam ${brl(-v.folga)} para fechar tudo até o casamento`}
            >
              <p>
                Pela projeção da conta (salários, parcelas, faturas e a previsão do dia a dia), você chega à véspera com {brl(v.saldoNaVespera)}.
                Tirando a reserva de {brl(reserva)} e os {brl(data.totais.falta)} que faltam (e não estão agendados), {v.folga >= 0 ? 'ainda sobra.' : 'não fecha.'}
              </p>
              {v.folga < 0 && (
                <p className="mt-2">
                  Para fechar: juntar <strong>{brl(v.cortePorMes)} a mais por mês</strong> até maio, negociar parte dos pagamentos para depois da festa,
                  ou rever itens ainda em orçamento. Antecipar dívidas fica para depois do casamento.
                </p>
              )}
              <label className="mt-3 flex items-center gap-2 text-xs">
                Reserva mínima na conta
                <span className="relative w-28">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-zinc-400">R$</span>
                  <input inputMode="decimal" className="campo num h-8 py-0.5 pl-8 text-right text-xs" value={reservaTxt} onChange={(e) => setReservaTxt(e.target.value.replace(/[^\d,.]/g, ''))} />
                </span>
              </label>
            </Aviso>
          )}

          {data.proximos?.length > 0 && (
            <Cartao className="p-3 md:p-4">
              <TituloSecao className="px-1 sm:px-2">Próximos pagamentos</TituloSecao>
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {data.proximos.slice(0, 8).map((l) => (
                  <li key={l.id}>
                    <button type="button" className="flex w-full items-center gap-3 px-1 py-2.5 text-left text-sm sm:px-2" onClick={() => abrirDetalhe(l)}>
                      <span className={`w-14 shrink-0 text-xs ${l.data < hojeISO() ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-zinc-500'}`}>{dataCurta(l.data, { anoRef: 0 })}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{l.detalhes.replace(/^casamento:\s*/i, '')}</span>
                        <span className="block truncate text-xs text-zinc-500">{l.conta}</span>
                      </span>
                      <Valor valor={Math.abs(l.valor)} cor="neutro" className="shrink-0 font-medium" />
                    </button>
                  </li>
                ))}
              </ul>
              {data.proximos.length > 8 && <p className="px-2 pt-1 text-xs text-zinc-500">e mais {data.proximos.length - 8} agendados</p>}
            </Cartao>
          )}

          <Cartao className="p-3 md:p-4">
            <TituloSecao className="px-1 sm:px-2" acao={
              <Alternador tamanho="p" rotulo="Quem paga" valor={filtro} aoMudar={setFiltro}
                opcoes={[{ valor: 'nossos', rotulo: 'Nossos' }, { valor: 'familia', rotulo: 'Família' }]} />
            }>
              Itens
            </TituloSecao>
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {itens.map((i) => {
                const quitado = i.falta <= 0.005 && i.valor > 0;
                return (
                  <li key={i.linha} className="px-1 py-3 sm:px-2">
                    <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => setPainel({ tipo: 'ver', linha: i.linha })}>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug">{i.item}</p>
                        <p className="mt-0.5 truncate text-xs text-zinc-500">
                          {[i.fornecedor, !i.nosso ? `paga: ${i.quemPaga}` : null, i.prazo ? `prazo ${dataCurta(i.prazo, { anoRef: 0 })}` : null, i.observacoes].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Valor valor={i.valor} cor="neutro" className="text-sm font-semibold" />
                        {i.nosso && !quitado && <p className="text-xs text-zinc-500">falta <Valor valor={i.falta} cor="neutro" /></p>}
                      </div>
                    </button>
                    {i.valor > 0 && i.nosso && <BarraProgresso className="mt-2 h-1.5" fracao={(i.pago + i.agendado) / i.valor} tom={quitado ? 'verde' : 'marca'} />}
                    <div className="mt-2 flex items-center gap-2">
                      {quitado
                        ? <Selo tom="verde"><BsCheckCircleFill className="mr-1 h-3 w-3" />Pago</Selo>
                        : <Selo tom={TOM_STATUS[i.status]}>{i.status}</Selo>}
                      {i.agendado > 0 && <span className="text-xs text-zinc-500">{brl(i.agendado)} agendado</span>}
                      <span className="flex-1" />
                      {i.nosso && !quitado && (
                        <Botao tamanho="p" variante="contorno" onClick={() => setPainel({ tipo: 'pagar', linha: i.linha })}><BsCashCoin /> Pagar</Botao>
                      )}
                      <Botao tamanho="iconeP" variante="fantasma" aria-label={`Editar ${i.item}`} onClick={() => setPainel({ tipo: 'editar', linha: i.linha })}><BsPencil className="h-4 w-4" /></Botao>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="px-2 pt-2 text-xs text-zinc-500">
              Toque num item para ver e editar os pagamentos. Cada pagamento vira um lançamento “Casamento: item”, e o que fica agendado entra na projeção do saldo.
            </p>
          </Cartao>
        </div>
      )}

      <Folha aberta={Boolean(painel)} aoFechar={() => setPainel(null)} titulo={titulo}>
        {painel?.tipo === 'ver' && itemAberto && (
          <DetalheItem item={itemAberto} aoFecharPainel={() => setPainel(null)}
            aoPlanejar={() => setPainel({ tipo: 'pagar', linha: itemAberto.linha })}
            aoEditar={() => setPainel({ tipo: 'editar', linha: itemAberto.linha })} />
        )}
        {painel?.tipo === 'pagar' && itemAberto && <FormPlano key={itemAberto.linha} item={itemAberto} aoFechar={() => setPainel({ tipo: 'ver', linha: itemAberto.linha })} />}
        {painel?.tipo === 'editar' && itemAberto && <FormItem key={itemAberto.linha} item={itemAberto} aoFechar={() => setPainel({ tipo: 'ver', linha: itemAberto.linha })} />}
        {painel?.tipo === 'novo' && <FormItem key="novo" item={null} aoFechar={() => setPainel(null)} />}
      </Folha>
    </Estrutura>
  );
}
