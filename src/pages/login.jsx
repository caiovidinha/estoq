import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { BsEye, BsEyeSlash } from 'react-icons/bs';
import Logo from '@/components/layout/Logo';
import Botao from '@/components/ui/Botao';
import { Aviso } from '@/components/ui/Basicos';

export default function Login() {
  const router = useRouter();
  const [senha, setSenha] = useState('');
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ senha }),
      });
      const corpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(corpo.erro || 'Não foi possível entrar');
      const volta = typeof router.query.volta === 'string' && router.query.volta.startsWith('/') && !router.query.volta.startsWith('//')
        ? router.query.volta : '/';
      window.location.href = volta;
    } catch (err) {
      setErro(err.message);
      setEnviando(false);
    }
  }

  return (
    <>
      <Head><title>Entrar · Cashflow</title></Head>
      <main className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center"><Logo /></div>
          <form onSubmit={entrar} className="cartao space-y-4 p-6">
            <div>
              <h1 className="text-lg font-semibold">Entrar</h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Seus dados financeiros ficam protegidos por senha.</p>
            </div>
            <div className="relative">
              <label htmlFor="senha" className="sr-only">Senha</label>
              <input id="senha" type={ver ? 'text' : 'password'} autoComplete="current-password" autoFocus required
                value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" className="campo pr-11" />
              <button type="button" onClick={() => setVer((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-400 hover:text-zinc-700"
                aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}>
                {ver ? <BsEyeSlash className="h-4 w-4" /> : <BsEye className="h-4 w-4" />}
              </button>
            </div>
            {erro && <Aviso tom="erro">{erro}</Aviso>}
            <Botao type="submit" tamanho="g" className="w-full" carregando={enviando}>Entrar</Botao>
          </form>
        </div>
      </main>
    </>
  );
}

Login.semEstrutura = true;
