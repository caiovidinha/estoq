import Link from 'next/link';
import { useRouter } from 'next/router';

const ABAS = [
  { href: '/investimentos', rotulo: 'Carteira' },
  { href: '/investimentos/rebalanceamento', rotulo: 'Rebalancear' },
  { href: '/investimentos/simulador', rotulo: 'Independência' },
  { href: '/investimentos/valuation', rotulo: 'Valuation' },
  { href: '/investimentos/assistente', rotulo: 'Assistente' },
];

export default function AbasInvestimentos() {
  const { pathname } = useRouter();
  return (
    <nav className="-mx-4 mb-5 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Investimentos">
      {ABAS.map((a) => {
        const on = pathname === a.href;
        return (
          <Link key={a.href} href={a.href} aria-current={on ? 'page' : undefined}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ${on ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'}`}>
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
