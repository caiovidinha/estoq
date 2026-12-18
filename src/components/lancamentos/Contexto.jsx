import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Folha from '@/components/ui/Folha';
import Formulario from './Formulario';
import Detalhe from './Detalhe';
import { enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import { hojeISO } from '@/lib/format';

const Ctx = createContext(null);

/** Controla os painéis globais: novo lançamento, edição e detalhe. */
export function ProvedorLancamentos({ children }) {
  const { avisar } = useToast();
  const [painel, setPainel] = useState(null); // { modo: 'novo'|'editar'|'detalhe', l, chave }

  const fechar = useCallback(() => setPainel(null), []);
  const abrirNovo = useCallback((modelo) => setPainel({ modo: 'novo', l: modelo || null, chave: Date.now() }), []);
  const abrirEdicao = useCallback((l) => setPainel({ modo: 'editar', l, chave: Date.now() }), []);
  const abrirDetalhe = useCallback((l) => setPainel({ modo: 'detalhe', l, chave: Date.now() }), []);

  const efetivar = useCallback(async (l) => {
    try {
      if (l.transferencia) await enviar('/api/transferencias', 'PATCH', { id: l.id, versao: l.versao, efetivado: true });
      else await enviar(`/api/lancamentos/${encodeURIComponent(l.id)}`, 'PATCH', { versao: l.versao, efetivado: true });
      avisar(l.tipo === 'RECEITA' ? `${l.detalhes || l.categoria}: recebido` : `${l.detalhes || l.categoria}: pago`);
    } catch (e) {
      avisar(e.message, { tom: 'erro' });
    }
  }, [avisar]);

  // Tecla N abre um novo lançamento (fora de campos de texto)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return;
      e.preventDefault();
      abrirNovo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abrirNovo]);

  const valor = useMemo(() => ({ abrirNovo, abrirEdicao, abrirDetalhe, efetivar }), [abrirNovo, abrirEdicao, abrirDetalhe, efetivar]);

  const titulo = painel?.modo === 'editar' ? 'Editar lançamento' : painel?.modo === 'detalhe' ? 'Lançamento' : 'Novo lançamento';

  return (
    <Ctx.Provider value={valor}>
      {children}
      <Folha aberta={Boolean(painel)} aoFechar={fechar} titulo={titulo}>
        {painel?.modo === 'detalhe' ? (
          <Detalhe
            key={painel.chave}
            l={painel.l}
            aoFechar={fechar}
            aoEditar={abrirEdicao}
            aoDuplicar={(l) => {
              const { id, versao, ...modelo } = l;
              abrirNovo({ ...modelo, data: hojeISO(), competencia: undefined, efetivado: l.fonte !== 'credito' });
            }}
          />
        ) : painel && (
          <Formulario key={painel.chave} lancamento={painel.l} aoSalvar={fechar} />
        )}
      </Folha>
    </Ctx.Provider>
  );
}

export function useLancamentos() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLancamentos fora do ProvedorLancamentos');
  return c;
}
