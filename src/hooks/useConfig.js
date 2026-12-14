import { useMemo } from 'react';
import { useApi } from '@/lib/cliente';

/** Categorias (com ícones), contas e cartões da aba Configurações. */
export function useConfig() {
  const { data, error, isLoading, mutate } = useApi('/api/config', { revalidateOnFocus: false, dedupingInterval: 60000 });
  const icones = useMemo(() => Object.fromEntries((data?.categorias || []).map((c) => [c.nome, c.icone])), [data]);
  return {
    categorias: data?.categorias || [],
    contas: data?.contas || [],
    cartoes: data?.cartoes || [],
    icones,
    modoTeste: Boolean(data?.modoTeste),
    planilha: data?.planilha || null,
    carregando: isLoading,
    erro: error,
    recarregar: mutate,
  };
}
