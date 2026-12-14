import { useState } from 'react';
import { BsBoxArrowRight, BsBoxArrowUpRight, BsPlusLg } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import { Cartao, TituloSecao, Rotulo, Aviso } from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';
import Valor from '@/components/ui/Valor';
import IconeCategoria from '@/components/ui/IconeCategoria';
import { useConfig } from '@/hooks/useConfig';
import { enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import { ICONES_CATEGORIA } from '@/lib/icones';

export async function getServerSideProps() {
  const { extrairIdPlanilha } = await import('@/server/google');
  const id = extrairIdPlanilha(process.env.GOOGLE_SHEETS_ID);
  return { props: { linkPlanilha: id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : null } };
}

export default function Ajustes({ linkPlanilha }) {
  const { categorias, contas, cartoes, recarregar, planilha } = useConfig();
  const { avisar } = useToast();
  const [nome, setNome] = useState('');
  const [icone, setIcone] = useState('BsTag');
  const [salvando, setSalvando] = useState(false);

  async function criar(e) {
    e.preventDefault();
    setSalvando(true);
    try {
      await enviar('/api/categorias', 'POST', { nome, icone });
      await recarregar();
      avisar(`Categoria "${nome}" criada`);
      setNome('');
    } catch (err) {
      avisar(err.message, { tom: 'erro' });
    } finally {
      setSalvando(false);
    }
  }

  async function sair() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <Estrutura titulo="Ajustes">
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao className="p-4 md:p-5 lg:row-span-2">
          <TituloSecao>Categorias ({categorias.length})</TituloSecao>
          <ul className="mb-5 flex flex-wrap gap-1.5">
            {categorias.map((c) => (
              <li key={c.nome} className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-sm dark:bg-zinc-800">
                <IconeCategoria nome={c.icone} className="h-3.5 w-3.5" /> {c.nome}
                <span className="text-xs text-zinc-400">{c.uso}</span>
              </li>
            ))}
          </ul>
          <form onSubmit={criar} className="space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div>
              <Rotulo htmlFor="nome-cat">Nova categoria</Rotulo>
              <input id="nome-cat" value={nome} onChange={(e) => setNome(e.target.value)} className="campo" placeholder="Ex.: Pets" required maxLength={40} />
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300">Ícone</legend>
              <div className="rolagem-fina grid max-h-40 grid-cols-8 gap-1 overflow-y-auto sm:grid-cols-10">
                {ICONES_CATEGORIA.map((i) => (
                  <button key={i} type="button" onClick={() => setIcone(i)} aria-pressed={icone === i} aria-label={i.replace(/^Bs/, '')}
                    className={`flex h-9 items-center justify-center rounded-lg ${icone === i ? 'bg-marca-600 text-white' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}>
                    <IconeCategoria nome={i} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </fieldset>
            <Botao type="submit" carregando={salvando}><BsPlusLg /> Criar categoria</Botao>
          </form>
        </Cartao>

        <Cartao className="p-4 md:p-5">
          <TituloSecao>Planilha conectada</TituloSecao>
          <p className="mb-4 text-sm"><strong>{planilha?.titulo || '…'}</strong>{planilha && <span className="text-zinc-500"> · ID terminado em {planilha.final}</span>}</p>
          <TituloSecao>Contas e cartões</TituloSecao>
          <p className="mb-1 text-sm font-medium">Contas</p>
          <p className="mb-3 text-sm text-zinc-500">{contas.join(', ') || '—'}</p>
          <p className="mb-1 text-sm font-medium">Cartões e limites</p>
          <ul className="space-y-1 text-sm">
            {cartoes.map((c) => <li key={c.nome} className="flex justify-between"><span>{c.nome}</span><Valor valor={c.limite} cor="neutro" /></li>)}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Contas e cartões vêm da aba Configurações; limites, da aba Cartões.</p>
          {linkPlanilha && (
            <a href={linkPlanilha} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-marca-600 hover:underline dark:text-marca-400">
              Abrir a planilha <BsBoxArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
        </Cartao>

        <Cartao className="p-4 md:p-5">
          <TituloSecao>Sessão</TituloSecao>
          <Aviso tom="info" className="mb-4">O acesso é protegido pela senha definida em <code>APP_PASSWORD</code>. Trocar a senha desconecta todos os aparelhos.</Aviso>
          <Botao variante="contorno" onClick={sair}><BsBoxArrowRight /> Sair deste aparelho</Botao>
        </Cartao>
      </div>
    </Estrutura>
  );
}
