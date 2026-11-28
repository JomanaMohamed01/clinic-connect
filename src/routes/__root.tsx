import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";

import appCss from "../styles.css?url";
import { ensureAuthReady } from "@/lib/clinic-storage";
import { endSigningOut, signingOutActive, subscribeSigningOut } from "@/lib/signing-out";
import { AppHeader } from "@/components/AppHeader";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Bloom Clinic — Warm, friendly appointment booking" },
      {
        name: "description",
        content:
          "Book 30-minute appointments with Bloom Clinic doctors in a few taps. Warm, friendly, and simple.",
      },
      { property: "og:title", content: "Bloom Clinic" },
      {
        property: "og:description",
        content: "Warm, friendly clinic appointment booking.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Nunito:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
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
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({
    select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname,
  });

  useEffect(() => {
    void ensureAuthReady();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col bg-background">
        {pathname !== "/" && pathname !== "/auth" && pathname !== "/reception" ? <AppHeader /> : null}
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <div key={pathname} className="flex flex-1 flex-col motion-safe:animate-auth-fade">
          <Outlet />
        </div>
      </div>
      <SigningOutOverlay />
      <PageLoadingOverlay />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}

function SigningOutOverlay() {
  const signingOut = useSyncExternalStore(subscribeSigningOut, signingOutActive, () => false);
  const status = useRouterState({ select: (state) => state.status });
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    if (signingOut && pathname === "/auth" && status === "idle") endSigningOut();
  }, [signingOut, pathname, status]);

  if (!signingOut || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-warm-gradient"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden="true" />
      <p className="text-base text-foreground">Signing out...</p>
    </div>,
    document.body,
  );
}

function PageLoadingOverlay() {
  const signingOut = useSyncExternalStore(subscribeSigningOut, signingOutActive, () => false);
  const navigating = useRouterState({
    select: (state) =>
      state.status === "pending" &&
      !!state.resolvedLocation &&
      state.resolvedLocation.pathname !== state.location.pathname,
  });

  if (signingOut || !navigating || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-4 bg-warm-gradient"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden="true" />
      <p className="text-base text-foreground">Loading...</p>
    </div>,
    document.body,
  );
}
