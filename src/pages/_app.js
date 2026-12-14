import { Inter } from 'next/font/google';
import { ProvedorToast } from '@/components/ui/Toast';
import { ProvedorLancamentos } from '@/components/lancamentos/Contexto';
import '@/styles/globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export default function App({ Component, pageProps }) {
  const conteudo = <Component {...pageProps} />;
  return (
    <>
      {/* A fonte vale também para painéis abertos fora da árvore (portais) */}
      <style jsx global>{`
        :root { --fonte: ${inter.style.fontFamily}; }
      `}</style>
      <ProvedorToast>
        {Component.semEstrutura ? conteudo : <ProvedorLancamentos>{conteudo}</ProvedorLancamentos>}
      </ProvedorToast>
    </>
  );
}
