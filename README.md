# PrivChat sticker admin frontend

Admin-only module assembled by privchat-application-front. Reuses front-contract,
front-kit, front-runtime, generated manifest registry and zh-CN/en-US catalogs.
No backend changes, customer upload entry points or production mock data.

Author CRUD; draft pack CRUD; ZIP import; new single-image pack creation;
private authenticated previews; explicit publish/offline/delete confirmations.
Authors are permission-gated selections; localized names are editable rows.
Missing APIs display errors and never become successful empty data.

See API_CONTRACT.md for current backend alignment and remaining acceptance gates.
Backend seeds must provide menus and permissions. Shell registration grants none.

Checks: `pnpm install`, `pnpm typecheck`, `pnpm test`; in the shell distribution,
`pnpm install`, `pnpm typecheck`, `pnpm build`. Tests use stubbed HTTP transport to
verify contracts; they are not evidence of backend business acceptance.

## Browser regression (HTTP stubs)

Run `pnpm test:browser`, then `pnpm test:browser:check` in another terminal.
The loopback fixture host is http://127.0.0.1:3188. It renders real module
components but supplies explicit HTTP stubs. It verifies PNG/ZIP multipart,
failure-preserved forms, permission-gated requests, draft/publish/offline UI,
and Blob preview/release. It is NOT real backend E2E. Screenshots and logs are
under ignored output/browser. The check runner uses npx @playwright/cli.

## Isolated real HTTP acceptance

Run `pnpm test:http` with explicit STICKER_HTTP_ORIGIN=http://127.0.0.1:PORT and
STICKER_TEST_DATABASE_URI=postgresql://sticker_test:test@127.0.0.1:55473/sticker_test.
The password text satisfies the Neton URI parser; the isolated PG uses trust.
Confirm the backend itself uses that database before issuing writes; the proxy
cannot independently prove the backend's database configuration.

The host at http://127.0.0.1:3189 forwards actual admin/app requests and cookies,
uses runtime fetchSession/login and permissions returned by the real backend,
and renders the unmodified module pages. It contains no fetch override, token
store, synthetic permission response or fabricated business result. It refuses
non-loopback backends. Only isolated test credentials are allowed.

This isolates component/API acceptance from an existing shell BrandMark error:
next/image default optimization is incompatible with output:export in next dev.
The shell config and branding component are not changed here. The dev error was not patched; full static-shell acceptance was subsequently completed as recorded below. Current local Next docs document the
unoptimized option; changing shell policy is outside this module's ownership.

For the opt-in backend fixture host, production login is deliberately not tested:
James's host signs short-lived test JWTs through the real JWT implementation and
uses the shared realm/RBAC pipeline. `pnpm test:http:check` reads STICKER_HTTP_CREDENTIALS from STICKER_HTTP_TOKEN_LOG, then reads ADMIN/READONLY/ACCOUNT/REFRESH from that private 0600 JSON file without printing tokens, creates a 0600 temporary
Playwright HttpOnly cookie state and deletes that file afterward. Generate fresh
business fixtures first with `pnpm test:http:fixtures`. Do not point this at
production tokens. Actual flow results/screenshots are retained in output/http;
only a successful REAL_HTTP_COMPONENT_FLOW_PASSED result proves execution.

Full built-shell check: with the same isolated environment, run `pnpm test:http:shell`
and visit http://127.0.0.1:3190. This serves the existing shell out/ unchanged
and proxies real admin/app HTTP, including cookies. No BrandMark/config edits.

## Executed acceptance (2026-10-21)

- Module typecheck and four API-contract tests passed.
- Shell registry (10 modules / 91 pages), locale parity, typecheck and production
  build passed; 97 static pages emitted.
- HTTP-stub component regression passed, including multipart, failure retention,
  permissions, state actions, mobile rendering and Blob URL release. This is
  separate from the real HTTP evidence below.
- Real component HTTP flow passed on port 3189, backed by isolated PostgreSQL,
  actual generated controllers, StorageOperator, shared JWT realm/RBAC and CSRF.
- Full unchanged built shell on port 3190 passed side-navigation Authors ->
  Sticker packs -> Authors, workspace tabs, author POST/PUT, empty draft creation
  and single-image fill, private preview, publish/offline, ZIP import, invalid ZIP
  failure retention and referenced-author deletion rejection.
- Full-shell read-only identity hid create/import/make/publish/offline actions.
  Real negative HTTP checks: read-only 403, account realm 401, refresh token 401,
  cookie write without CSRF 401. Offline historical image remained anonymously
  readable with bytes identical to the original uploaded PNG.

Evidence (local, ignored from commits):
- output/http/shell-evidence.json: sanitized real responses and authorization checks.
- output/http/shell-browser-result.log and shell-readonly.log: browser assertions.
- output/http/shell-01-uploaded-draft.png through shell-06-invalid-zip-preserved.png.
- output/http/shell-readonly.png; earlier component evidence is retained separately.

Reproduce after starting James's opt-in backend against the isolated DB:
1. Build privchat-application-front; start test:http:shell with the two isolated
   environment variables documented above.
2. Run pnpm test:http:fixtures for fresh uniquely named test data.
3. Run STICKER_FULL_SHELL=1 STICKER_HTTP_TOKEN_LOG=/tmp/sticker-http-host.log
   pnpm test:http:check. The credential file path is discovered from the log;
   JWT values are never printed. The temporary Playwright state is deleted.

Limits: authenticated identities are backend-issued test fixtures; production
login, MFA, role persistence and revocation were not tested. Navigation menus
come from actual V002 rows in isolated migration_check.system_menus, filtered
by the host's fixture permissions. The unchanged static shell still requests
its optimized brand image (404); the small fixture host does not implement
site-public/health endpoints (404, Service degraded). These non-sticker warnings
are retained in screenshots/logs, not hidden. No shell branding/config fixes,
backend-source edits, commits or deployment were performed.
