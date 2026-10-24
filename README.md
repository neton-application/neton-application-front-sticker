# PrivChat sticker admin frontend

## V005 Browser Closure (2026-10-24)

Final current-source gates passed: module typecheck, 11 unit tests, module build,
4 isolation tests (`pnpm test:http:isolation`), complete stub browser suite, and
both real component and rebuilt production-shell browser flows. Each real flow
captures 16 mutation responses and checks 30 exact denials (10 admin write routes
times read-only403/account401/refresh401), plus missing-CSRF denial, historical
original bytes, and read-only author/pack UI after rows have loaded.

The fixture is an independently created V005 PostgreSQL DB and the frozen backend
kexe on **55488**, not shared catalog55481 or old frontend55480. The harness
requires matching private handoff origin/database and refuses shared55479/55481.
Publication-policy assertions now wait for actual visibility without removing the
value assertion; real save helpers wait for mutation responses. Successful empty
draft/unreferenced-author deletion and referenced-author refusal are exercised.

Receipt: ignored `output/closure-v005/report.json`; full logs and screenshots are
retained there and under `/tmp/sticker-admin-closure.zIQpSi`. Earlier reports are
historical. Real shared realm/RBAC and generated production routes are used with
explicit backend fixture identities; this does not prove production login/MFA,
session revocation or mobile behavior. No Apple packs or account install changes.

The shell's frozen-version local dependency snapshots needed an offline refresh
and generated-link repair, recorded with hashes. Default Turbopack build then
passed for 97 pages; shell product sources and lockfile stayed unchanged. Its
build emitted a Next security-upgrade advisory; no dependency upgrade was made.

Admin-only module assembled by privchat-application-front. Reuses front-contract,
front-kit, front-runtime, generated manifest registry and zh-CN/en-US catalogs.
No backend changes, customer upload entry points or production mock data.

Author CRUD; draft pack CRUD; ZIP import; new single-image pack creation;
private authenticated previews; explicit publish/offline/delete confirmations.
Authors are permission-gated selections; localized names are editable rows.
Missing APIs display errors and never become successful empty data.

See API_CONTRACT.md for current backend alignment and remaining acceptance gates.
Backend seeds must provide menus and permissions. Shell registration grants none.

Checks: `pnpm install`, `pnpm typecheck`, `pnpm test`, `pnpm build` (module-only
production ESM bundles in ignored output/build); in the shell distribution,
`pnpm install`, `pnpm typecheck`, `pnpm build`. Tests use stubbed HTTP transport to
verify contracts; they are not evidence of backend business acceptance.

## Browser regression (HTTP stubs)

Run `pnpm test:browser`, then `pnpm test:browser:check` in another terminal.
The loopback fixture host is http://127.0.0.1:3188. It renders real module
components but supplies explicit HTTP stubs. It verifies PNG/ZIP multipart,
failure-preserved forms, permission-gated requests, draft/publish/offline UI,
and Blob preview/release. It is NOT real backend E2E. Screenshots and logs are
under ignored output/browser. The check runner uses npx @playwright/cli.

## Independent Pack Administration (2026-10-24)

The production pack page consumes `coverImageUrl` and integer `defaultInstall`
from the existing backend PackDto. Each row displays its own authenticated
cover, name, count and default/opt-in policy. Draft edits preserve 0/1, new drafts
default to 0, and image creation sends the chosen integer in multipart form.
ZIP import leaves `default_install` parsing to the server; no competing form
override is sent. Refresh, edit and publication confirmation show the persisted
metadata. All prior permissions, lifecycle rules and image constraints remain.

The 21-pack Apple catalog defaults only Smileys & Emotion (171 stickers);
the other 20 independent packs are opt-in. The UI does not implement account
installation state, seed data or a new consumer upload route.

Module typecheck, 11 unit/transport tests and module production build passed.
The expanded browser harness exercises real components with explicit HTTP stubs:
cover authentication/Blob cleanup, default flag retention/toggling, opt-in
creation, ZIP-result consumption, saved-policy publication, failed-form retention,
independent rows, missing/failed covers with retry, and read-only permissions.
Logs are under ignored output/pack-admin. These are not real-backend acceptance.
The real-HTTP harness additionally checks ZIP `default_install:1`, private cover
routes, unchanged edits, explicit 1 -> 0 -> 1 integer persistence and publication
of the imported policy. These assertions passed against McClintock's separate
disposable backend on 127.0.0.1:55480 and its V004-migrated PostgreSQL database on
55476. Historical image bytes remained identical after taking the image pack
offline. Read-only writes returned 403; account/refresh identities and cookie
writes without CSRF returned 401. Invalid ZIP and referenced-author deletion
were rejected with forms retained. Expected browser HTTP errors include the
initial unauthenticated session probe (401) and the two deliberate invalid-ZIP
and referenced-author deletion failures (400), not a hidden successful fallback.

Current evidence: ignored output/pack-admin/report.json, http-evidence.json and
http-check.log; browser screenshots under output/http. No catalog/iOS host or
its accounts were touched. This proves actual production module routes/storage
and shared auth/RBAC with backend-issued fixture identities, not production
login/MFA, mobile installation behavior or full shell navigation. The older
2026-10-21 evidence below is separate historical acceptance.

For McClintock's separate frontend validation host (never the clean catalog/iOS
host on 55479), explicitly set `STICKER_HTTP_PACK_ADMIN=1`,
`STICKER_HTTP_ORIGIN=http://127.0.0.1:55480`, and `STICKER_TEST_DATABASE_URI` to
the handed-off disposable `sticker_packs_*` database on 127.0.0.1:55476. Start
`pnpm test:http`, generate fresh fixtures with `pnpm test:http:fixtures`, then
run `pnpm test:http:check` with `STICKER_HTTP_CREDENTIALS_FILE` set to the handed-off
0600 `/tmp/sticker-packs.*/.../handoff-*` file. The checker verifies its origin,
does not print tokens, closes its browser, and removes temporary cookie state.
This opt-in does not relax the historical host's separate database safety gate.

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
