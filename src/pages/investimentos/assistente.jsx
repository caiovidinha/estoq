import { useEffect, useRef, useState } from 'react';
import { BsSend, BsStars } from 'react-icons/bs';
import Estrutura from '@/components/layout/Estrutura';
import AbasInvestimentos from '@/components/investimentos/Abas';
import { Cartao, Aviso } from '@/components/ui/Basicos';
import Botao from '@/components/ui/Botao';

const SUGESTOES = [
  'Minha carteira está bem diversificada?',
  'Onde devo aportar R$ 1.000 este mês?',
  'Compare BBAS3 e ITUB4 para dividendos',
];

export default function Assistente() {
  const [historico, setHistorico] = useState([]);
  const [texto, setTexto] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const fim = useRef(null);

  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [historico, carregando]);

  async function perguntar(msg) {
    const message = (msg ?? texto).trim();
    if (!message || carregando) return;
    setErro('');
    setTexto('');
    const anterior = historico;
    setHistorico((h) => [...h, { role: 'user', content: message }]);
    setCarregando(true);
    try {
      const res = await fetch('/api/investimentos/chat', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, history: anterior }),
      });
      const j = await res.json();
      if (!res.ok || !j.success) throw new Error(j.error || 'Sem resposta');
      setHistorico((h) => [...h, { role: 'assistant', content: j.reply }]);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <Estrutura titulo="Investimentos" subtitulo="Pergunte sobre a sua carteira">
      <AbasInvestimentos />
      <Cartao className="flex min-h-[60dvh] flex-col">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {!historico.length && (
            <div className="flex flex-col items-center py-8 text-center">
              <BsStars className="mb-3 h-8 w-8 text-marca-500" aria-hidden="true" />
              <p className="font-medium">O assistente conhece sua carteira e as cotações do dia.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGESTOES.map((s) => (
                  <button key={s} type="button" onClick={() => perguntar(s)} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">{s}</button>
                ))}
              </div>
            </div>
          )}
          {historico.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-marca-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800'}`}>
                {m.content}
              </div>
            </div>
          ))}
          {carregando && <div className="w-24 animate-pulse rounded-2xl bg-zinc-100 px-4 py-2.5 text-sm text-zinc-500 dark:bg-zinc-800">Pensando…</div>}
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          <div ref={fim} />
        </div>
        <form className="flex gap-2 border-t border-zinc-100 p-3 dark:border-zinc-800" onSubmit={(e) => { e.preventDefault(); perguntar(); }}>
          <label htmlFor="pergunta" className="sr-only">Pergunta</label>
          <input id="pergunta" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva sua pergunta" className="campo flex-1" />
          <Botao type="submit" tamanho="icone" aria-label="Enviar" carregando={carregando}><BsSend className="h-4 w-4" /></Botao>
        </form>
      </Cartao>
      <p className="mt-3 text-xs text-zinc-500">Respostas geradas por IA (Groq, variável GROQ_API_KEY). Não é recomendação de investimento.</p>
    </Estrutura>
  );
}
