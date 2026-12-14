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
import {
  brl, pct, parseValor, hojeISO, dataCurta, partesISO, MESES,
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

function FormPagamento({ item, aoFechar }) {
  const { contas, cartoes } = useConfig();
  const { avisar } = useToast();
  const hoje = hojeISO();
  const [f, setF] = useState({
    valor: item.falta ? String(item.falta).replace('.', ',') : '',
    data: item.prazo && item.prazo > hoje ? item.prazo : hoje,
    fonte: 'conta',
    conta: contas[0] || '',
    efetivado: !(item.prazo && item.prazo > hoje),
    parcelas: 1,
  });
  const [erroMsg, setErroMsg] = useState('');
  const [enviando, setEnviando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => {
    const opcoes = f.fonte === 'credito' ? cartoes.map((c) => c.nome) : contas;
    if (!opcoes.includes(f.conta)) set('conta', opcoes[0] || '');
  }, [f.fonte, contas, cartoes]); // eslint-disable-line react-hooks/exhaustive-deps

  async function salvar(e) {
    e.preventDefault();
    setErroMsg('');
    setEnviando(true);
    try {
      await enviar('/api/casamento/pagamento', 'POST', {
        linha: item.linha, item: item.item, valor: parseValor(f.valor), data: f.data, fonte: f.fonte,
        conta: f.conta, efetivado: f.efetivado, parcelas: f.parcelas,
      });
      avisar(f.fonte === 'credito' ? 'Lançado no cartão' : f.efetivado ? 'Pagamento registrado' : 'Pagamento agendado');
      aoFechar();
    } catch (err) {
      setErroMsg(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <p className="text-sm text-zinc-500">Falta <Valor valor={item.falta} cor="neutro" className="font-semibold text-zinc-800 dark:text-zinc-200" /> de <Valor valor={item.valor} cor="neutro" />.</p>
      <CampoDinheiro id="valor-pag" rotulo="Valor" valor={f.valor} aoMudar={(v) => set('valor', v)} autoFoco />
      <Alternador className="w-full" rotulo="Como" valor={f.fonte} aoMudar={(v) => set('fonte', v)}
        opcoes={[{ valor: 'conta', rotulo: 'Pix/débito' }, { valor: 'credito', rotulo: 'Cartão' }]} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Rotulo htmlFor="data-pag">Data</Rotulo>
          <input id="data-pag" type="date" className="campo" value={f.data} onChange={(e) => e.target.value && setF((x) => ({ ...x, data: e.target.value, efetivado: x.fonte === 'conta' ? e.target.value <= hoje : x.efetivado }))} />
        </div>
        <div>
          <Rotulo htmlFor="conta-pag">{f.fonte === 'credito' ? 'Cartão' : 'Conta'}</Rotulo>
          <select id="conta-pag" className="campo" value={f.conta} onChange={(e) => set('conta', e.target.value)}>
            {(f.fonte === 'credito' ? cartoes.map((c) => c.nome) : contas).map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
      </div>
      {f.fonte === 'credito' ? (
        <div>
          <Rotulo htmlFor="parc-pag">Parcelas</Rotulo>
          <select id="parc-pag" className="campo" value={f.parcelas} onChange={(e) => set('parcelas', Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? 'À vista' : `${n}x de ${brl(parseValor(f.valor) / n)}`}</option>)}
          </select>
        </div>
      ) : (
        <Interruptor ligado={f.efetivado} aoMudar={(v) => set('efetivado', v)} rotulo="Já paguei"
          descricao={f.efetivado ? 'Conta como pago' : 'Fica agendado e entra na projeção do saldo'} />
      )}
      {erroMsg && <Aviso tom="erro">{erroMsg}</Aviso>}
      <Botao type="submit" tamanho="g" className="w-full" carregando={enviando}>
        {f.fonte === 'credito' ? 'Lançar no cartão' : f.efetivado ? 'Registrar pagamento' : 'Agendar pagamento'}
      </Botao>
    </form>
  );
}

function FormItem({ item, aoFechar }) {
  const { avisar } = useToast();
  const novo = !item;
  const [f, setF] = useState({
    item: item?.item || '',
    fornecedor: item?.fornecedor || '',
    valor: item ? String(item.valor).replace('.', ',') : '',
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
      const corpo = { ...f, valor: parseValor(f.valor) };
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

  const itens = useMemo(() => (data?.itens || [])
    .filter((i) => (filtro === 'nossos' ? i.nosso : !i.nosso))
    .sort((a, b) => (a.falta <= 0) - (b.falta <= 0) || ORDEM_STATUS[a.status] - ORDEM_STATUS[b.status] || b.falta - a.falta), [data, filtro]);

  const v = data?.viabilidade;
  const titulo = { pagar: painel?.item?.item, editar: painel?.item?.item, novo: 'Novo item' }[painel?.tipo];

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
                    <div className="flex items-start gap-3">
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
                    </div>
                    {i.valor > 0 && i.nosso && <BarraProgresso className="mt-2 h-1.5" fracao={(i.pago + i.agendado) / i.valor} tom={quitado ? 'verde' : 'marca'} />}
                    <div className="mt-2 flex items-center gap-2">
                      {quitado
                        ? <Selo tom="verde"><BsCheckCircleFill className="mr-1 h-3 w-3" />Pago</Selo>
                        : <Selo tom={TOM_STATUS[i.status]}>{i.status}</Selo>}
                      {i.agendado > 0 && <span className="text-xs text-zinc-500">{brl(i.agendado)} agendado</span>}
                      <span className="flex-1" />
                      {i.nosso && !quitado && (
                        <Botao tamanho="p" variante="contorno" onClick={() => setPainel({ tipo: 'pagar', item: i })}><BsCashCoin /> Pagar</Botao>
                      )}
                      <Botao tamanho="iconeP" variante="fantasma" aria-label={`Editar ${i.item}`} onClick={() => setPainel({ tipo: 'editar', item: i })}><BsPencil className="h-4 w-4" /></Botao>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="px-2 pt-2 text-xs text-zinc-500">
              Pagamentos registrados aqui viram lançamentos “Casamento: item” e a aba Casamento soma sozinha. Pagamento agendado entra na projeção do saldo.
            </p>
          </Cartao>
        </div>
      )}

      <Folha aberta={Boolean(painel)} aoFechar={() => setPainel(null)} titulo={titulo}>
        {painel?.tipo === 'pagar' && <FormPagamento key={painel.item.linha} item={painel.item} aoFechar={() => setPainel(null)} />}
        {(painel?.tipo === 'editar' || painel?.tipo === 'novo') && <FormItem key={painel.item?.linha || 'novo'} item={painel.item} aoFechar={() => setPainel(null)} />}
      </Folha>
    </Estrutura>
  );
}
