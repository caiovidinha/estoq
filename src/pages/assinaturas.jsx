import { useMemo, useState } from 'react';
import { BsArrowRepeat, BsCheckCircleFill } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import {
  Cartao, TituloSecao, SeletorMes, ListaEsqueleto, Vazio, ErroCarga, Selo,
} from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import { useApi, enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import { competenciaAtual, brl, dataCurta, nomeCompetencia } from '@/lib/format';

export default function Assinaturas() {
  const { avisar } = useToast();
  const [comp, setComp] = useState(competenciaAtual());
  const { data, error, mutate } = useApi(`/api/assinaturas?competencia=${comp}`);
  const [enviando, setEnviando] = useState(false);
  const [marcadas, setMarcadas] = useState(null); // null = todas as pendentes

  const pendentes = useMemo(() => (data?.lista || []).filter((a) => !a.lancadaId), [data]);
  const escolhidas = marcadas ?? new Set(pendentes.map((a) => a.nome));
  const totalEscolhido = pendentes.filter((a) => escolhidas.has(a.nome)).reduce((t, a) => t + a.valor, 0);
  const grupos = useMemo(() => {
    const g = {};
    (data?.lista || []).forEach((a) => { (g[a.grupo || 'Outras'] ||= []).push(a); });
    return Object.entries(g);
  }, [data]);

  function alternar(nome) {
    const s = new Set(escolhidas);
    if (s.has(nome)) s.delete(nome); else s.add(nome);
    setMarcadas(s);
  }

  async function lancar() {
    setEnviando(true);
    try {
      const r = await enviar('/api/assinaturas', 'POST', { competencia: comp, nomes: [...escolhidas] });
      avisar(r.criados ? `${r.criados} assinaturas lançadas na fatura de ${nomeCompetencia(comp, { semAno: true })}` : 'Nada novo para lançar');
      setMarcadas(null);
    } catch (e) {
      avisar(e.message, { tom: 'erro' });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Estrutura titulo="Assinaturas" subtitulo={data ? `${brl(data.totalMensal)} por mês` : ' '}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SeletorMes competencia={comp} aoMudar={(c) => { setComp(c); setMarcadas(null); }} />
        {data && pendentes.length > 0 && (
          <Botao onClick={lancar} carregando={enviando} disabled={!escolhidas.size}>
            Lançar {escolhidas.size} na fatura ({brl(totalEscolhido)})
          </Botao>
        )}
      </div>
      {error && <ErroCarga erro={error} tentar={() => mutate()} />}
      {!data && !error && <Cartao className="p-4"><ListaEsqueleto /></Cartao>}

      {data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {grupos.map(([grupo, itens]) => (
              <Cartao key={grupo} className="p-3 md:p-4">
                <TituloSecao className="px-2">{grupo}</TituloSecao>
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {itens.map((a) => (
                    <li key={a.nome} className="flex items-center gap-3 px-2 py-2.5">
                      {a.lancadaId ? (
                        <BsCheckCircleFill className="h-5 w-5 shrink-0 text-emerald-500" aria-label="Já lançada" />
                      ) : (
                        <input type="checkbox" checked={escolhidas.has(a.nome)} onChange={() => alternar(a.nome)}
                          className="h-5 w-5 shrink-0 rounded accent-marca-600" aria-label={`Lançar ${a.nome}`} />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.nome}</p>
                        <p className="text-xs text-zinc-500">{a.cartao} · cobra dia {a.dia} ({dataCurta(a.lancamento.data)})</p>
                      </div>
                      {a.lancadaId && <Selo tom="verde">lançada</Selo>}
                      <Valor valor={a.valor} cor="neutro" className="text-sm font-semibold" />
                    </li>
                  ))}
                </ul>
              </Cartao>
            ))}
            {!grupos.length && <Cartao><Vazio icone={BsArrowRepeat} titulo="Nenhuma assinatura">Cadastre na aba Assinaturas da planilha.</Vazio></Cartao>}
          </div>
          <Cartao className="h-fit p-4 md:p-5">
            <TituloSecao>Por cartão</TituloSecao>
            <ul className="space-y-2 text-sm">
              {Object.entries(data.porCartao).sort((a, b) => b[1] - a[1]).map(([c, v]) => (
                <li key={c} className="flex justify-between"><span>{c}</span><Valor valor={v} cor="neutro" className="font-medium" /></li>
              ))}
            </ul>
            <div className="mt-4 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
              <div className="flex justify-between"><span className="text-zinc-500">Por mês</span><Valor valor={data.totalMensal} cor="neutro" className="font-semibold" /></div>
              <div className="flex justify-between"><span className="text-zinc-500">Por ano</span><Valor valor={data.totalMensal * 12} cor="neutro" className="font-semibold" /></div>
            </div>
            <p className="mt-4 text-xs text-zinc-500">O app reconhece as que já estão no extrato do crédito para não lançar duas vezes. Assinaturas marcadas como “Anterior” na planilha entram com a data do mês anterior.</p>
          </Cartao>
        </div>
      )}
    </Estrutura>
  );
}
