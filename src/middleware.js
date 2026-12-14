// Exige login em todas as páginas e rotas da API.
import { NextResponse } from 'next/server';
import { COOKIE_SESSAO, senhaConfigurada, tokenValido } from './server/sessao.js';

const PUBLICOS = ['/login', '/api/auth/login', '/api/auth/logout'];

export async function middleware(req) {
  const { pathname, search } = req.nextUrl;
  if (PUBLICOS.includes(pathname)) return NextResponse.next();

  if (!senhaConfigurada()) {
    // Sem senha definida: liberado só no desenvolvimento local
    if (process.env.NODE_ENV !== 'production') return NextResponse.next();
    return new NextResponse('Configure a variável APP_PASSWORD para usar o app.', {
      status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  if (await tokenValido(req.cookies.get(COOKIE_SESSAO)?.value)) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ ok: false, erro: 'Sessão expirada. Entre de novo.' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname === '/' ? '' : `?volta=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Arquivos estáticos e do PWA ficam de fora
  matcher: ['/((?!_next/static|_next/image|icons/|favicon.ico|manifest.json|browserconfig.xml|sw.js|workbox-).*)'],
};
