import { useEffect, useState } from 'react';
import { BsArrowDownUp } from 'react-icons/bs';
import Botao from '@/components/ui/Botao';
import { Interruptor, Rotulo, Aviso } from '@/components/ui/Basicos';
import { useConfig } from '@/hooks/useConfig';
import { enviar } from '@/lib/cliente';
import { useToast } from '@/components/ui/Toast';
import { hojeISO, parseValor } from '@/lib/format';

const ehCaixinha = (nome) => /caixinha|porquinho|reserva|cofrinho/i.test(nome);

/** Tira de uma conta e põe em outra (ou numa caixinha): cria a saída e a entrada juntas. */
export default function FormTransferencia({ aoSalvar }) {
  const { contas } = useConfig();
  const { avisar } = useToast();
  const hoje = hojeISO();
  const [f, setF] = useState(() => ({
    valor: '', data: hoje, detalhes: '', efetivado: true,
    de: contas.find((c) => !ehCaixinha(c)) || contas[0] || '',
    para: contas.find(ehCaixinha) || contas[1] || '',
  }));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    setF((x) => ({
      ...x,
      de: contas.includes(x.de) ? x.de : contas.find((c) => !ehCaixinha(c)) || contas[0] || '',
      para: contas.includes(x.para) ? x.para : contas.find(ehCaixinha) || contas[1] || '',
    }));
  }, [contas]);

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    const valor = parseValor(f.valor);
    if (!valor) return setErro('Informe o valor.');
    if (f.de === f.para) return setErro('Escolha contas diferentes.');
    setSalvando(true);
    try {
      await enviar('/api/transferencias', 'POST', { ...f, valor, efetivado: f.efetivado && f.data <= hoje });
      avisar(ehCaixinha(f.para) ? `Guardado em ${f.para}` : 'Transferência lançada');
      aoSalvar?.();
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const seletorConta = (id, rotulo, campo) => (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <select id={id} className="campo" value={f[campo]} onChange={(e) => set(campo, e.target.value)}>
        {contas.map((c) => <option key={c}>{c}</option>)}
      </select>
    </div>
  );

  return (
    <form onSubmit={salvar} className="space-y-5">
      <div>
        <Rotulo htmlFor="valor-transf">Valor</Rotulo>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-medium text-zinc-400">R$</span>
          <input id="valor-transf" data-autofoco inputMode="decimal" autoComplete="off" placeholder="0,00" value={f.valor}
            onChange={(e) => set('valor', e.target.value.replace(/[^\d.,]/g, ''))}
            className="campo num h-14 pl-12 text-2xl font-semibold" />
        </div>
      </div>

      <div className="space-y-2">
        {seletorConta('transf-de', 'Sai de', 'de')}
        <div className="flex justify-center">
          <button type="button" aria-label="Inverter contas" onClick={() => setF((x) => ({ ...x, de: x.para, para: x.de }))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">
            <BsArrowDownUp className="h-4 w-4" />
          </button>
        </div>
        {seletorConta('transf-para', 'Vai para', 'para')}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Rotulo htmlFor="data-transf">Data</Rotulo>
          <input id="data-transf" type="date" className="campo" value={f.data}
            onChange={(e) => e.target.value && setF((x) => ({ ...x, data: e.target.value, efetivado: e.target.value <= hoje }))} />
        </div>
        <div>
          <Rotulo htmlFor="det-transf">Descrição</Rotulo>
          <input id="det-transf" className="campo" value={f.detalhes} placeholder="Opcional" onChange={(e) => set('detalhes', e.target.value)} />
        </div>
      </div>

      {f.data <= hoje
        ? <Interruptor ligado={f.efetivado} aoMudar={(v) => set('efetivado', v)} rotulo="Já foi feita" descricao={f.efetivado ? 'Os saldos já mudam' : 'Fica agendada'} />
        : <p className="text-xs text-zinc-500">Fica agendada para o dia escolhido.</p>}

      <p className="text-xs text-zinc-500">Não conta como gasto nem como receita: o dinheiro só muda de lugar.</p>
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      <Botao type="submit" tamanho="g" className="w-full" carregando={salvando}>Transferir</Botao>
    </form>
  );
}
