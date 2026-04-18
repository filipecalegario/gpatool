import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/hooks/use-auth";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe.
        </p>
        <div className="mt-6">
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Voltar
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "GPA-Tool — Divulgação científica automatizada" },
      {
        name: "description",
        content:
          "Gere automaticamente conteúdos de divulgação científica a partir de papers: textos para blog, redes sociais e imagens prontas para publicar.",
      },
      { property: "og:title", content: "GPA-Tool — Divulgação científica automatizada" },
      { name: "twitter:title", content: "GPA-Tool — Divulgação científica automatizada" },
      { name: "description", content: "GPA-Tool automates content generation and distribution for scientific dissemination." },
      { property: "og:description", content: "GPA-Tool automates content generation and distribution for scientific dissemination." },
      { name: "twitter:description", content: "GPA-Tool automates content generation and distribution for scientific dissemination." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7cddb6ef-73ae-4cd3-925a-fcae75b2245a/id-preview-f3b7f68e--204e590c-f451-427b-b50d-655eb76cbbea.lovable.app-1776454750637.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7cddb6ef-73ae-4cd3-925a-fcae75b2245a/id-preview-f3b7f68e--204e590c-f451-427b-b50d-655eb76cbbea.lovable.app-1776454750637.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <AuthProvider>
      <Outlet />
      <Toaster />
    </AuthProvider>
  );
}
