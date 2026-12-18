import { useState } from 'react';
import { BsPencil, BsTrash3, BsFiles, BsCheckLg, BsArrowCounterclockwise } from 'react-icons/bs';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import { Selo, Aviso } from '@/components/ui/Basicos';
import { CirculoCategoria, NOME_FONTE, situacaoSelo } from './ItemLancamento';
import { enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import { isoParaBR, nomeCompetencia } from '@/lib/format';

function Linha({ rotulo, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="text-zinc-500 dark:text-zinc-400">{rotulo}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

/** Conteúdo do painel de detalhe com as ações do lançamento. */
export default function Detalhe({ l, aoEditar, aoDuplicar, aoFechar }) {
  const { avisar } = useToast();
  const [ocupado, setOcupado] = useState(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [erro, setErro] = useState('');
  const selo = situacaoSelo(l);
  const t = l.transferencia;
  const url = `/api/lancamentos/${encodeURIComponent(l.id)}`;

  async function alternarSituacao() {
    setOcupado('situacao');
    setErro('');
    try {
      if (t) await enviar('/api/transferencias', 'PATCH', { id: l.id, versao: l.versao, efetivado: !l.efetivado });
      else await enviar(url, 'PATCH', { versao: l.versao, efetivado: !l.efetivado });
      avisar(t ? (l.efetivado ? 'Transferência voltou para agendada' : 'Transferência feita') : l.efetivado ? 'Voltou para pendente' : l.tipo === 'RECEITA' ? 'Marcado como recebido' : 'Marcado como pago');
      aoFechar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(null);
    }
  }

  async function excluir() {
    setOcupado('excluir');
    setErro('');
    try {
      if (t) {
        await enviar('/api/transferencias', 'DELETE', { id: l.id, versao: l.versao });
        aoFechar();
        avisar('Transferência excluída', {
          acao: {
            rotulo: 'Desfazer',
            fn: () => enviar('/api/transferencias', 'POST', {
              de: t.de, para: t.para, valor: Math.abs(l.valor), data: l.data, detalhes: l.detalhes, efetivado: l.efetivado,
            }).then(() => avisar('Transferência restaurada')).catch((e) => avisar(e.message, { tom: 'erro' })),
          },
        });
        return;
      }
      await enviar(url, 'DELETE', { versao: l.versao });
      aoFechar();
      const { id, versao, ...copia } = l;
      avisar('Lançamento excluído', {
        acao: {
          rotulo: 'Desfazer',
          fn: () => enviar('/api/lancamentos', 'POST', { ...copia, valor: Math.abs(l.valor) })
            .then(() => avisar('Lançamento restaurado'))
            .catch((e) => avisar(e.message, { tom: 'erro' })),
        },
      });
    } catch (e) {
      setErro(e.message);
      setOcupado(null);
    }
  }

  const rotuloEfetivar = t ? 'Marcar como feita' : l.tipo === 'RECEITA' ? 'Marcar recebido' : 'Marcar pago';

  return (
    <div>
      <div className="flex items-center gap-3 pb-4">
        <CirculoCategoria categoria={l.categoria} tipo={l.tipo} transferencia={Boolean(t)} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{l.detalhes || l.categoria}</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t ? `${t.de} → ${t.para}` : l.categoria}</p>
        </div>
        <div className="text-right">
          <Valor valor={t ? Math.abs(l.valor) : l.valor} cor={t ? 'neutro' : l.valor > 0 ? 'auto' : 'neutro'} className="text-xl font-bold" />
          {selo && <div className="mt-1"><Selo tom={selo.tom}>{selo.texto}</Selo></div>}
        </div>
      </div>

      <dl className="divide-y divide-zinc-100 border-y border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
        <Linha rotulo="Data">{isoParaBR(l.data)}</Linha>
        <Linha rotulo={l.fonte === 'credito' ? 'Fatura' : 'Mês de referência'}><span className="capitalize">{nomeCompetencia(l.competencia)}</span></Linha>
        {t ? (
          <>
            <Linha rotulo="Sai de">{t.de}</Linha>
            <Linha rotulo="Vai para">{t.para}</Linha>
          </>
        ) : <Linha rotulo={l.fonte === 'credito' ? 'Cartão' : 'Conta'}>{l.conta || '—'}</Linha>}
        <Linha rotulo="Origem">{NOME_FONTE[l.fonte]}{l.fixa ? ' · fixa' : ''}</Linha>
        <Linha rotulo="Situação">{l.situacao || '—'}</Linha>
        <Linha rotulo="Planilha"><span className="text-zinc-500">{l.fonte === 'conta' ? 'Extrato' : l.fonte === 'credito' ? 'Extrato Crédito' : 'Extrato VR'}, linha {l.id.split(':')[1]}</span></Linha>
      </dl>

      {erro && <Aviso tom="erro" className="mt-4">{erro}</Aviso>}

      {confirmarExclusao ? (
        <div className="mt-5 rounded-2xl bg-rose-50 p-4 dark:bg-rose-950/40">
          <p className="text-sm font-medium text-rose-900 dark:text-rose-100">{t ? 'Excluir a transferência (saída e entrada)?' : 'Excluir este lançamento da planilha?'}</p>
          <p className="mt-0.5 text-xs text-rose-800/80 dark:text-rose-200/80">A linha é apagada. Dá para desfazer logo em seguida.</p>
          <div className="mt-3 flex gap-2">
            <Botao variante="perigo" carregando={ocupado === 'excluir'} onClick={excluir}>Excluir</Botao>
            <Botao variante="fantasma" onClick={() => setConfirmarExclusao(false)}>Cancelar</Botao>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {l.fonte !== 'credito' || !l.efetivado ? (
            <Botao className="col-span-2" variante={l.efetivado ? 'secundario' : 'sucesso'} tamanho="g" carregando={ocupado === 'situacao'} onClick={alternarSituacao}>
              {l.efetivado ? <><BsArrowCounterclockwise className="h-4 w-4" /> Voltar para pendente</> : <><BsCheckLg className="h-4 w-4" /> {l.fonte === 'credito' ? 'Marcar fatura paga' : rotuloEfetivar}</>}
            </Botao>
          ) : (
            <Botao className="col-span-2" variante="secundario" tamanho="g" carregando={ocupado === 'situacao'} onClick={alternarSituacao}>
              <BsArrowCounterclockwise className="h-4 w-4" /> Voltar para em aberto
            </Botao>
          )}
          {!t && <Botao variante="contorno" onClick={() => aoEditar(l)}><BsPencil className="h-4 w-4" /> Editar</Botao>}
          {!t && <Botao variante="contorno" onClick={() => aoDuplicar(l)}><BsFiles className="h-4 w-4" /> Duplicar</Botao>}
          {t && <p className="col-span-2 text-center text-xs text-zinc-500">Para mudar valor ou contas, exclua e lance de novo: as duas pontas saem juntas.</p>}
          <Botao variante="fantasma" className="col-span-2 text-rose-600 dark:text-rose-400" onClick={() => setConfirmarExclusao(true)}>
            <BsTrash3 className="h-4 w-4" /> Excluir
          </Botao>
        </div>
      )}
    </div>
  );
}
