import * as React from "react";
import { createRoot } from "react-dom/client";
import { FrontClientProvider } from "@neton/application-front-runtime/client-context";
import { I18nProvider } from "@neton/application-front-runtime/i18n";
import { runtimeCatalogs } from "@neton/application-front-runtime/messages";
import PackPage from "../../src/pages/pack-list";
import AuthorPage from "../../src/pages/author-list";
import messages from "../../src/locales/en-US";
import type { Pack } from "../../src/lib/api";

const params = new URLSearchParams(location.search);
const author = { id: "9007199254740993", name: "Fixture author", bio: "Test only", status: 1 };
const pack: Pack = { id: "9007199254740995", packId: "fixture-pack", authorId: author.id, name: { en: "Fixture pack" }, version: 1, publicationState: 1,
  stickers: [{ stickerId: "10", key: "smile", emoji: "", width: 1, height: 1, mimeType: "image/png", size: 68, imageUrl: "/must-not-be-used" }], coverId: "11", createdAt: 0, coverImageUrl: "/admin/sticker/resource/get/11", defaultInstall: 1 };
if (params.has("no-cover")) pack.coverImageUrl = null;
const records: Array<{path:string;method:string;body:unknown;credentials?:RequestCredentials;csrf:string|null}> = [];
const created: string[] = [], revoked: string[] = [];
const createUrl = URL.createObjectURL.bind(URL), revokeUrl = URL.revokeObjectURL.bind(URL);
URL.createObjectURL = blob => { const url = createUrl(blob); created.push(url); return url; };
URL.revokeObjectURL = url => { revoked.push(url); revokeUrl(url); };
Object.assign(window, { stickerTest: { records, created, revoked } });
window.fetch = async (input, init = {}) => {
  const path = new URL(String(input), location.origin).pathname;
  const method = init.method ?? "GET";
  records.push({ path, method, body: init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : init.body ? JSON.parse(String(init.body)) : null, credentials: init.credentials, csrf: new Headers(init.headers).get('X-Neton-Csrf') });
  const respond = (data: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify({ code: status === 200 ? 0 : 10004, message: "FORBIDDEN", data }), { status, headers: { "Content-Type": "application/json" } }));
  if (!path.startsWith("/admin/sticker/")) return respond(null, 404);
  if (path.includes("/resource/")) return params.has("cover-fail") ? respond(null, 403) : new Response(Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="), c => c.charCodeAt(0)), { headers: { "Content-Type": "image/png" } });
  if (method !== "GET") {
    if (params.has("fail")) return respond(null, 403);
    if (path.endsWith("/update") || path.endsWith("/create")) Object.assign(pack, JSON.parse(String(init.body)));
    // Response fixture models server-parsed ZIP metadata; no client ZIP parser is under test here.
    if (path.endsWith("/import")) { pack.defaultInstall = 0; pack.packId = "apple-opt-in"; pack.name = { en: "Apple opt-in pack" }; }
    if (path.endsWith("/publish")) pack.publicationState = 2;
    if (path.endsWith("/offline")) pack.publicationState = 3;
    return respond(pack);
  }
  if (path.endsWith("/simple-list")) return respond([author]);
  const list = path.includes("/author/") ? [author] : params.has("empty") ? [] : params.has("catalog")
    ? [pack, { ...pack, id: "9007199254740996", packId: "second-independent-pack", name: { en: "Second pack" }, defaultInstall: 0, coverId: "12", coverImageUrl: "/admin/sticker/resource/get/12" }]
    : [pack];
  return respond({ list, total: list.length, page: 1, size: 20, totalPages: 1 });
};
const permissions = params.has("no-read") ? [] : params.has("read-only") ? ["sticker:pack:query"] : params.has("no-author") ? ["sticker:pack:*"] : ["sticker:*:*"];
createRoot(document.getElementById("root")!).render(
  <I18nProvider config={{ defaultLocale: "en-US", locales: ["en-US"] }} catalogs={{ ...runtimeCatalogs, sticker: { "en-US": messages } }}>
    <FrontClientProvider user={{ userId: "1", username: "fixture", nickname: "Fixture", avatar: "", homePath: "/" }} roles={[]} menus={[]} permissions={permissions}>
      <div className="p-5"><p role="note" className="mb-5 border border-amber-500 p-3">HTTP STUB COMPONENT TEST ONLY. Not real backend E2E.</p>{params.has("authors") ? <AuthorPage /> : <PackPage />}</div>
    </FrontClientProvider>
  </I18nProvider>,
);
