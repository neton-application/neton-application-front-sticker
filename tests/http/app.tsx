import * as React from "react";
import { createRoot } from "react-dom/client";
import { FrontClientProvider } from "@neton/application-front-runtime/client-context";
import { fetchSession, login, type SessionResult } from "@neton/application-front-runtime/client";
import { I18nProvider } from "@neton/application-front-runtime/i18n";
import { runtimeCatalogs } from "@neton/application-front-runtime/messages";
import { Button, Field, Input } from "@neton/application-front-kit";
import PackPage from "../../src/pages/pack-list";
import AuthorPage from "../../src/pages/author-list";
import messages from "../../src/locales/en-US";

// Test host only: real runtime authentication and real HTTP. No fetch overrides.
function Host() {
  const [session, setSession] = React.useState<SessionResult | null>(null);
  const [error, setError] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [page, setPage] = React.useState("authors");
  const reload = () => fetchSession().then(setSession);
  React.useEffect(() => { void reload(); }, []);
  return <div className="p-5 space-y-4">
    <p role="note">ISOLATED REAL HTTP TEST. No stubs. Not full shell navigation acceptance.</p>
    {error && <p role="alert">{error}</p>}
    {!session ? <p>Checking real session...</p> : session.state !== "authenticated" ? <form className="max-w-sm space-y-3" onSubmit={async e => {
      e.preventDefault(); if (pending) return;
      const data = new FormData(e.currentTarget); setPending(true); setError("");
      try {
        const response = await login(String(data.get("username")), String(data.get("password")));
        if (response.code !== 0 || response.data?.status !== "authenticated") throw new Error(response.message ?? "Login did not authenticate; MFA is not bypassed by this test host.");
        await reload();
      } catch (cause) { setError(cause instanceof Error ? cause.message : "Login failed"); }
      finally { setPending(false); }
    }}>
      {session.state === "unavailable" && <p role="alert">Backend session endpoint unavailable. No test permissions are fabricated.</p>}
      <Field label="Test username"><Input name="username" autoComplete="username" required /></Field>
      <Field label="Test password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <Button type="submit" disabled={pending}>Sign in to isolated backend</Button>
      <Button type="button" onClick={reload}>Reload real session</Button>
    </form> : <FrontClientProvider {...session.info}>
      <nav className="flex gap-3"><Button onClick={() => setPage("authors")}>Authors page</Button><Button onClick={() => setPage("packs")}>Packs page</Button><Button onClick={reload}>Reload real session</Button></nav>
      {page === "authors" ? <AuthorPage /> : <PackPage />}
    </FrontClientProvider>}
  </div>;
}
createRoot(document.getElementById("root")!).render(<I18nProvider config={{ defaultLocale: "en-US", locales: ["en-US"] }} catalogs={{ ...runtimeCatalogs, sticker: { "en-US": messages } }}><Host /></I18nProvider>);
