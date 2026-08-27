import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 text-fg">
      <div className="liquid-glass w-full max-w-sm space-y-5 rounded-[28px] p-6">
        <div>
          <p className="font-display text-xs tracking-[0.22em] text-muted uppercase">Barrage</p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Save a name on the local high-score board.</p>
        </div>
        {authEnabled ? (
          <div className="space-y-2">
            {GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                className="w-full rounded-xl border border-border-strong bg-elevated px-4 py-3 text-sm font-medium text-fg transition-transform duration-150 hover:border-ice"
              >
                Continue with {p.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Sign-in is disabled.</p>
        )}
        <Link to="/" className="block text-center text-sm text-muted hover:text-fg">
          Back to hangar
        </Link>
      </div>
    </main>
  );
}
