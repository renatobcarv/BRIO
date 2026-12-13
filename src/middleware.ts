import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/env";
import { isFutureRoute, isOwner } from "@/lib/edition";

export async function middleware(req: NextRequest) {
  const isLogin = req.nextUrl.pathname.startsWith("/login");
  const url = SUPABASE_URL;
  const key = SUPABASE_KEY;

  // Sem configuração: nunca libera o app, só mostra o login com aviso.
  if (!url || !key) {
    if (isLogin) return NextResponse.next();
    return NextResponse.redirect(new URL("/login?erro=config", req.url));
  }

  let res = NextResponse.next({ request: req });
  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    // getClaims valida o token localmente (sem ida ao servidor de auth a cada página).
    const { data } = await supabase.auth.getClaims();
    const user = data?.claims?.sub ?? null;
    // Visitante na raiz vê o site de vendas; nas outras rotas, o login.
    if (!user && !isLogin) return NextResponse.redirect(new URL(req.nextUrl.pathname === "/" ? "/sobre" : "/login", req.url));
    if (user && isLogin) return NextResponse.redirect(new URL("/", req.url));
    // Áreas futuras: só a conta do dono entra; as demais veem o aviso de "em breve".
    if (user && isFutureRoute(req.nextUrl.pathname) && !isOwner(data?.claims?.email as string | undefined)) return NextResponse.redirect(new URL("/em-breve", req.url));
    return res;
  } catch {
    // Falha ao falar com o Supabase: bloqueia por segurança.
    if (isLogin) return res;
    return NextResponse.redirect(new URL("/login?erro=conexao", req.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|apple-touch-icon.png|icon-192.png|icon-512.png|pantera|exercicios|mascotes|medalhas|cards|bestiario/|atalhos|financas/|metas/|cinema/|masmorra/|mochila/[a-z_]+\\.webp$|hero/[a-z]+\\.webp$|noema/|espiritual/bg/|sobre|cadastro|privacidade|termos|api/agenda|sw\\.js|api/sistema/cron).*)"],
};
