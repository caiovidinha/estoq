import {
  BsHouseDoor, BsHouseDoorFill, BsListUl, BsCalendarCheck, BsCalendarCheckFill, BsCreditCard, BsCreditCardFill,
  BsGraphUp, BsPieChart, BsHeart, BsHeartFill, BsPieChartFill, BsArrowRepeat, BsCashStack, BsGraphUpArrow, BsGear, BsGearFill,
} from 'react-icons/bs';

export const NAVEGACAO = [
  { href: '/', rotulo: 'Início', icone: BsHouseDoor, iconeAtivo: BsHouseDoorFill },
  { href: '/casamento', rotulo: 'Casamento', icone: BsHeart, iconeAtivo: BsHeartFill },
  { href: '/lancamentos', rotulo: 'Lançamentos', icone: BsListUl },
  { href: '/agenda', rotulo: 'A pagar e receber', curto: 'Agenda', icone: BsCalendarCheck, iconeAtivo: BsCalendarCheckFill },
  { href: '/cartoes', rotulo: 'Cartões', icone: BsCreditCard, iconeAtivo: BsCreditCardFill },
  { href: '/planejamento', rotulo: 'Planejamento', curto: 'Planejar', icone: BsGraphUp },
  { href: '/relatorios', rotulo: 'Relatórios', icone: BsPieChart, iconeAtivo: BsPieChartFill },
  { href: '/assinaturas', rotulo: 'Assinaturas', icone: BsArrowRepeat },
  { href: '/dividas', rotulo: 'Dívidas', icone: BsCashStack },
  { href: '/investimentos', rotulo: 'Investimentos', icone: BsGraphUpArrow },
  { href: '/ajustes', rotulo: 'Ajustes', icone: BsGear, iconeAtivo: BsGearFill },
];

/** Abas fixas na barra inferior do celular (o "+" fica no meio). */
export const ABAS_CELULAR = ['/', '/casamento', '/planejamento'];

export function ativo(href, pathname) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}
