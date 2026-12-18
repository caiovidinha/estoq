import { useEffect, useMemo, useState } from 'react';
import { BsPlusLg, BsSearch } from 'react-icons/bs';
import Botao from '@/components/ui/Botao';
import IconeCategoria from '@/components/ui/IconeCategoria';
import { Alternador, Interruptor, Rotulo, Aviso } from '@/components/ui/Basicos';
import { useConfig } from '@/hooks/useConfig';
import { enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import FormTransferencia from './FormTransferencia';
import {
  brl, hojeISO, somarDias, parseValor, nomeCompetencia, somarMeses,
} from '@/lib/format';

const FONTES = [
  { valor: 'conta', rotulo: 'Conta' },
  { valor: 'credito', rotulo: 'Crédito' },
  { valor: 'vr', rotulo: 'VR' },
];

function estadoInicial(base, config) {
  const hoje = hojeISO();
  const fonte = base?.fonte || 'conta';
  const tipo = base?.tipo || 'DESPESA';
  return {
    tipo,
    fonte,
    valor: base?.valor ? String(Math.abs(base.valor)).replace('.', ',') : '',
    categoria: base?.categoria || '',
    data: base?.data || hoje,
    competencia: base?.competencia || (base?.data || hoje).slice(0, 7),
    competenciaManual: Boolean(base?.competencia && base.competencia !== (base.data || '').slice(0, 7)),
    conta: base?.conta && base.fonte !== 'vr' ? base.conta
      : fonte === 'credito' ? config.cartoes[0]?.nome || '' : config.contas[0] || '',
    detalhes: base?.detalhes || '',
    efetivado: base ? base.efetivado ?? fonte !== 'credito' : true,
    fixa: Boolean(base?.fixa),
    parcelas: 1,
  };
}

/**
 * Formulário único para criar ou editar qualquer lançamento (conta, crédito ou VR).
 * `lancamento`: quando presente com id, edita; sem id, serve de modelo (duplicar).
 */
export default function Formulario({ lancamento, aoSalvar }) {
  const config = useConfig();
  const { avisar } = useToast();
  const editando = Boolean(lancamento?.id);
  const [f, setF] = useState(() => estadoInicial(lancamento, config));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(null);
  const [busca, setBusca] = useState('');
  const [novaCategoria, setNovaCategoria] = useState(null);

  const set = (campo, valor) => setF((x) => ({ ...x, [campo]: valor }));

  // Preenche conta/cartão padrão quando a configuração chega ou a fonte muda
  useEffect(() => {
    setF((x) => {
      if (x.fonte === 'vr') return x;
      const opcoes = x.fonte === 'credito' ? config.cartoes.map((c) => c.nome) : config.contas;
      if (opcoes.includes(x.conta)) return x;
      return { ...x, conta: opcoes[0] || '' };
    });
  }, [f.fonte, config.cartoes, config.contas]);

  // O mês de referência acompanha a data, a menos que tenha sido escolhido à mão
  useEffect(() => {
    if (!f.competenciaManual) setF((x) => ({ ...x, competencia: x.data.slice(0, 7) }));
  }, [f.data, f.competenciaManual]);

  const categorias = useMemo(() => {
    const lista = [...config.categorias].sort((a, b) => b.uso - a.uso);
    const q = busca.trim().toLowerCase();
    return q ? lista.filter((c) => c.nome.toLowerCase().includes(q)) : lista;
  }, [config.categorias, busca]);

  const valorNum = parseValor(f.valor);
  const hoje = hojeISO();
  const opcoesCompetencia = [-1, 0, 1, 2, 3].map((n) => somarMeses(f.data.slice(0, 7), n));
  if (!opcoesCompetencia.includes(f.competencia)) opcoesCompetencia.unshift(f.competencia);

  const mudarFonte = (fonte) => setF((x) => ({
    ...x,
    fonte,
    efetivado: editando ? x.efetivado : fonte !== 'credito',
    tipo: fonte === 'credito' && !editando ? 'DESPESA' : x.tipo,
    parcelas: 1,
  }));

  async function criarCategoria() {
    const nome = (novaCategoria || '').trim();
    if (!nome) return;
    try {
      await enviar('/api/categorias', 'POST', { nome, icone: 'BsTag' });
      await config.recarregar();
      set('categoria', nome);
      setNovaCategoria(null);
      avisar(`Categoria "${nome}" criada`);
    } catch (e) {
      avisar(e.message, { tom: 'erro' });
    }
  }

  async function salvar(e, continuar = false) {
    e?.preventDefault();
    setErro('');
    if (!valorNum) return setErro('Informe o valor.');
    if (!f.categoria) return setErro('Escolha uma categoria.');
    setSalvando(continuar ? 'novo' : 'salvar');
    const corpo = {
      fonte: f.fonte,
      tipo: f.tipo,
      valor: Math.abs(valorNum),
      categoria: f.categoria,
      data: f.data,
      competencia: f.competencia,
      conta: f.fonte === 'vr' ? '' : f.conta,
      detalhes: f.detalhes,
      efetivado: f.efetivado,
      fixa: f.fixa,
      parcelas: f.fonte === 'credito' ? f.parcelas : 1,
    };
    try {
      if (editando) {
        await enviar(`/api/lancamentos/${encodeURIComponent(lancamento.id)}`, 'PUT', { ...corpo, versao: lancamento.versao });
        avisar('Lançamento atualizado');
      } else {
        const r = await enviar('/api/lancamentos', 'POST', corpo);
        avisar(r.criados > 1 ? `${r.criados} parcelas lançadas` : 'Lançamento salvo');
      }
      if (continuar) {
        setF((x) => ({ ...x, valor: '', detalhes: '', parcelas: 1 }));
      } else {
        aoSalvar?.();
      }
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(null);
    }
  }

  const ehFatura = lancamento?.fatura;
  const nomeConta = f.fonte === 'credito' ? 'Cartão' : 'Conta';
  const opcoesConta = f.fonte === 'credito' ? config.cartoes.map((c) => c.nome) : config.contas;

  const tipos = [{ valor: 'DESPESA', rotulo: 'Despesa' }, { valor: 'RECEITA', rotulo: 'Receita' }];
  if (!editando) tipos.push({ valor: 'TRANSF', rotulo: 'Transferir' });
  const seletorTipo = (
    <Alternador rotulo="Tipo" valor={f.tipo} opcoes={tipos} className="flex-1"
      aoMudar={(v) => setF((x) => ({ ...x, tipo: v, fonte: v === 'TRANSF' ? 'conta' : x.fonte }))} />
  );

  if (f.tipo === 'TRANSF') {
    return (
      <div className="space-y-5">
        <div className="flex">{seletorTipo}</div>
        <FormTransferencia aoSalvar={aoSalvar} />
      </div>
    );
  }

  return (
    <form onSubmit={salvar} className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {seletorTipo}
        <Alternador rotulo="Onde" valor={f.fonte} aoMudar={mudarFonte} opcoes={editando ? FONTES.filter((o) => o.valor === f.fonte) : FONTES} className="flex-1" />
      </div>

      <div>
        <Rotulo htmlFor="valor">Valor</Rotulo>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-medium text-zinc-400">R$</span>
          <input
            id="valor"
            data-autofoco
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={f.valor}
            disabled={ehFatura}
            onChange={(e) => set('valor', e.target.value.replace(/[^\d.,]/g, ''))}
            className={`campo num h-14 pl-12 text-2xl font-semibold ${f.tipo === 'RECEITA' ? 'text-emerald-600 dark:text-emerald-400' : ''}`}
          />
        </div>
        {ehFatura && <p className="mt-1 text-xs text-zinc-500">O valor da fatura é calculado pela planilha.</p>}
        {f.fonte === 'credito' && f.parcelas > 1 && valorNum > 0 && (
          <p className="mt-1 text-xs text-zinc-500">{f.parcelas}x de {brl(valorNum / f.parcelas)}</p>
        )}
      </div>

      <div>
        <Rotulo dica={f.categoria || undefined}>Categoria</Rotulo>
        {config.categorias.length > 12 && (
          <div className="relative mb-2">
            <BsSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar categoria" className="campo h-10 pl-9 text-sm" aria-label="Buscar categoria" />
          </div>
        )}
        <div className="rolagem-fina -mx-1 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto px-1 py-0.5">
          {categorias.map((c) => {
            const on = f.categoria === c.nome;
            return (
              <button
                key={c.nome}
                type="button"
                onClick={() => set('categoria', c.nome)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${on
                  ? 'border-marca-600 bg-marca-600 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'}`}
              >
                <IconeCategoria nome={c.icone} className="h-3.5 w-3.5" />
                {c.nome}
              </button>
            );
          })}
          {novaCategoria === null ? (
            <button type="button" onClick={() => setNovaCategoria(busca)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-zinc-300 px-3 py-1.5 text-sm text-zinc-500 hover:text-zinc-800 dark:border-zinc-700">
              <BsPlusLg className="h-3 w-3" /> Nova
            </button>
          ) : (
            <span className="inline-flex items-center gap-1">
              <input autoFocus value={novaCategoria} onChange={(e) => setNovaCategoria(e.target.value)} placeholder="Nome" aria-label="Nome da nova categoria"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); criarCategoria(); } if (e.key === 'Escape') { e.stopPropagation(); setNovaCategoria(null); } }}
                className="campo h-9 w-36 rounded-full py-1 text-sm" />
              <Botao tamanho="p" onClick={criarCategoria}>Criar</Botao>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Rotulo htmlFor="data">Data</Rotulo>
          <input id="data" type="date" value={f.data} onChange={(e) => e.target.value && set('data', e.target.value)} className="campo" required />
          <div className="mt-1.5 flex gap-1.5">
            {[['Hoje', hoje], ['Ontem', somarDias(hoje, -1)]].map(([r, d]) => (
              <button key={r} type="button" onClick={() => set('data', d)}
                className={`rounded-lg px-2 py-0.5 text-xs font-medium ${f.data === d ? 'bg-marca-100 text-marca-700 dark:bg-marca-950 dark:text-marca-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'}`}>
                {r}
              </button>
            ))}
          </div>
        </div>
        {f.fonte !== 'vr' && (
          <div>
            <Rotulo htmlFor="conta">{nomeConta}</Rotulo>
            <select id="conta" value={f.conta} onChange={(e) => set('conta', e.target.value)} className="campo">
              {opcoesConta.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        )}
      </div>

      <div>
        <Rotulo htmlFor="detalhes">Descrição</Rotulo>
        <input id="detalhes" value={f.detalhes} onChange={(e) => set('detalhes', e.target.value)} placeholder="Ex.: Mercado, iFood, Uber" className="campo" maxLength={120} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Rotulo htmlFor="competencia" dica={f.fonte === 'credito' ? 'fatura' : 'referência'}>
            {f.fonte === 'credito' ? 'Mês da fatura' : 'Mês'}
          </Rotulo>
          <select id="competencia" value={f.competencia} className="campo capitalize"
            onChange={(e) => setF((x) => ({ ...x, competencia: e.target.value, competenciaManual: true }))}>
            {opcoesCompetencia.map((c) => <option key={c} value={c}>{nomeCompetencia(c)}</option>)}
          </select>
        </div>
        {f.fonte === 'credito' && !editando && (
          <div>
            <Rotulo htmlFor="parcelas">Parcelas</Rotulo>
            <select id="parcelas" value={f.parcelas} onChange={(e) => set('parcelas', Number(e.target.value))} className="campo">
              {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? 'À vista' : `${n}x`}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 px-4 py-1 dark:divide-zinc-800 dark:border-zinc-800">
        {!(f.fonte === 'credito' && f.parcelas > 1) && (
          <div className="py-2">
            <Interruptor
              ligado={f.efetivado}
              aoMudar={(v) => set('efetivado', v)}
              rotulo={f.fonte === 'credito' ? 'Fatura já paga' : f.tipo === 'RECEITA' ? 'Já recebi' : 'Já paguei'}
              descricao={f.efetivado ? null : f.fonte === 'credito' ? 'Entra no limite do cartão' : 'Fica na agenda de contas'}
            />
          </div>
        )}
        {f.fonte !== 'vr' && (
          <div className="py-2">
            <Interruptor ligado={f.fixa} aoMudar={(v) => set('fixa', v)} rotulo="Fixa / recorrente"
              descricao="Salário, aluguel, contas do mês. Desligado = gasto do dia a dia." />
          </div>
        )}
      </div>

      {erro && <Aviso tom="erro">{erro}</Aviso>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {!editando && (
          <Botao variante="secundario" tamanho="g" carregando={salvando === 'novo'} disabled={Boolean(salvando)} onClick={(e) => salvar(e, true)}>
            Salvar e lançar outro
          </Botao>
        )}
        <Botao type="submit" tamanho="g" carregando={salvando === 'salvar'} disabled={Boolean(salvando)} className="sm:min-w-[9rem]">
          {editando ? 'Salvar alterações' : 'Salvar'}
        </Botao>
      </div>
    </form>
  );
}
