import { useMemo, useState } from 'react';
import { BsCalendarCheck } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, Alternador, ListaEsqueleto, Vazio, ErroCarga, Aviso,
} from '@/components/ui/Basicos';
import Valor from '@/components/ui/Valor';
import ItemLancamento from '@/components/lancamentos/ItemLancamento';
import { useLancamentos } from '@/components/lancamentos/Contexto';
import { useApi } from '@/lib/cliente';
import {
  hojeISO, somarDias, nomeCompetencia, diasEntre,
} from '@/lib/format';

const TIPOS = [
  { valor: '', rotulo: 'Tudo' },
  { valor: 'DESPESA', rotulo: 'A pagar' },
  { valor: 'RECEITA', rotulo: 'A receber' },
];

function Secao({ titulo, descricao, itens, hoje, destaque }) {
  const { abrirDetalhe, efetivar } = useLancamentos();
  if (!itens.length) return null;
  const entrar = itens.filter((l) => l.valor > 0).reduce((t, l) => t + l.valor, 0);
  const sair = itens.filter((l) => l.valor < 0).reduce((t, l) => t + l.valor, 0);
  return (
    <Cartao className={`p-3 md:p-4 ${destaque ? 'border-rose-200 dark:border-rose-900/60' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-2 pb-2">
        <div>
          <h2 className={`font-semibold ${destaque ? 'text-rose-700 dark:text-rose-400' : ''}`}>{titulo}</h2>
          {descricao && <p className="text-xs text-zinc-500 dark:text-zinc-400">{descricao}</p>}
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {entrar > 0 && <>receber <Valor valor={entrar} className="font-semibold" /></>}
          {entrar > 0 && sair < 0 && ' · '}
          {sair < 0 && <>pagar <Valor valor={-sair} cor="neutro" className="font-semibold text-zinc-800 dark:text-zinc-200" /></>}
        </p>
      </div>
      <ul>
        {itens.map((l) => <ItemLancamento key={l.id} l={l} hoje={hoje} aoAbrir={abrirDetalhe} aoEfetivar={efetivar} />)}
      </ul>
    </Cartao>
  );
}

/** Contas a pagar e a receber (conta e VR), das atrasadas às próximas. */
export default function Agenda() {
  const [tipo, setTipo] = useState('');
  const { data, error, isLoading, mutate } = useApi('/api/lancamentos?situacao=pendente&ordem=asc&limite=500');
  const hoje = hojeISO();

  const secoes = useMemo(() => {
    const itens = (data?.itens || []).filter((l) => l.fonte !== 'credito' && l.data && (!tipo || l.tipo === tipo));
    const fimSemana = somarDias(hoje, 7);
    const atrasados = itens.filter((l) => l.data < hoje);
    const semana = itens.filter((l) => l.data >= hoje && l.data <= fimSemana);
    const depois = itens.filter((l) => l.data > fimSemana);
    const porMes = [];
    depois.forEach((l) => {
      const comp = l.data.slice(0, 7);
      const g = porMes[porMes.length - 1];
      if (g && g.comp === comp) g.itens.push(l);
      else porMes.push({ comp, itens: [l] });
    });
    return { atrasados, semana, porMes: porMes.slice(0, 6), total: itens.length };
  }, [data, tipo, hoje]);

  const maisAntigo = secoes.atrasados[0]?.data;

  return (
    <Estrutura titulo="A pagar e receber" subtitulo="Conta corrente e vale benefícios">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Alternador rotulo="Tipo" opcoes={TIPOS} valor={tipo} aoMudar={setTipo} />
      </div>

      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {isLoading && !data && <Cartao className="p-4"><ListaEsqueleto linhas={6} /></Cartao>}

      {data && secoes.atrasados.length > 3 && (
        <Aviso tom="alerta" className="mb-4" titulo="Hora de pôr em dia">
          Toque no <strong>✓</strong> do que já foi pago ou recebido (a data original é mantida).
          O que não vai mais acontecer, abra e exclua. Assim o saldo e o planejamento voltam a ficar certos.
        </Aviso>
      )}

      <div className="space-y-4">
        <Secao destaque titulo={`Atrasados (${secoes.atrasados.length})`}
          descricao={maisAntigo ? `O mais antigo venceu há ${diasEntre(maisAntigo, hoje)} dias` : null}
          itens={secoes.atrasados} hoje={hoje} />
        <Secao titulo="Próximos 7 dias" itens={secoes.semana} hoje={hoje} />
        {secoes.porMes.map((g) => (
          <Secao key={g.comp} titulo={<span className="capitalize">{nomeCompetencia(g.comp)}</span>} itens={g.itens} hoje={hoje} />
        ))}
        {data && secoes.total === 0 && (
          <Cartao><Vazio icone={BsCalendarCheck} titulo="Tudo em dia">Nenhuma conta pendente.</Vazio></Cartao>
        )}
      </div>
    </Estrutura>
  );
}
