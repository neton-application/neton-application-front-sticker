import { test } from "node:test";
import assert from "node:assert/strict";
import { canAct, canEditPack, coverResourceId, draftBody, packAction, packInput, page, saveAuthor, savePack, uploadDraft, type Pack } from "../src/lib/api";
import { namesMap, nameRows } from "../src/lib/forms";

const pack: Pack = { id: "9223372036854775806", packId: "classic", authorId: "9223372036854775805", name: { en: "Classic" }, version: 1, publicationState: 1, stickers: [{ stickerId: "42", key: "smile", emoji: "", width: 1, height: 1, mimeType: "image/png", size: 4, imageUrl: "" }], coverId: "42", createdAt: 0, coverImageUrl: "/admin/sticker/resource/get/42", defaultInstall: 1 };

test("draft editing preserves both integer flags; new independent packs are opt-in", () => {
  assert.equal(packInput().defaultInstall, 0);
  for (const defaultInstall of [0, 1] as const) {
    assert.deepEqual(packInput({ ...pack, defaultInstall }), { id: pack.id, packId: pack.packId, authorId: pack.authorId, name: pack.name, version: pack.version, defaultInstall });
  }
});

test("cover URLs accept only private admin resource paths and retain lossless IDs", () => {
  assert.equal(coverResourceId("/admin/sticker/resource/get/9223372036854775806"), pack.id);
  for (const url of ["https://evil.test/admin/sticker/resource/get/42", "//evil.test/admin/sticker/resource/get/42", "/app/sticker/resource/42", "/admin/sticker/resource/get/42?token=secret", "/admin/sticker/resource/get/../42", "/admin/sticker/resource/get/0", "/admin/sticker/resource/get/42#fragment", "/admin/sticker/resource/get/42\n", "javascript:alert(1)"]) assert.equal(coverResourceId(url), null);
});

test("publication-state action policy rejects empty drafts and offline edits", () => {
  assert.equal(canEditPack(pack), true);
  assert.equal(canAct(pack, "publish"), true);
  assert.equal(canAct({ ...pack, stickers: [] }, "publish"), false);
  assert.equal(canAct(pack, "offline"), false);
  for (const publicationState of [2, 3] as const) {
    const row = { ...pack, publicationState };
    assert.equal(canEditPack(row), false);
    assert.equal(canAct(row, "publish"), false);
    assert.equal(canAct(row, "delete"), false);
    assert.equal(canAct(row, "offline"), publicationState === 2);
  }
});

test("locale rows preserve wire Map and reject duplicates/empty/invalid locale", () => {
  assert.deepEqual({ ...namesMap(nameRows(pack.name)) }, pack.name);
  assert.throws(() => namesMap([{ locale: "en", value: "A" }, { locale: "en", value: "B" }]));
  assert.throws(() => namesMap([{ locale: "en", value: " " }]));
  assert.throws(() => namesMap([{ locale: "bad_locale", value: "X" }]));
  assert.throws(() => namesMap([]));
});

test("HTTP adapter uses PUT, lossless IDs, admin-only multipart and action bodies", async () => {
  const original = globalThis.fetch;
  const requests: Array<{ url: string; init: RequestInit }> = [];
  globalThis.fetch = async (url, init = {}) => {
    requests.push({ url: String(url), init });
    return new Response(JSON.stringify({ code: 0, data: pack }), { headers: { "Content-Type": "application/json" } });
  };
  try {
    await saveAuthor({ id: pack.authorId, name: "Author", bio: "Biography", status: 1 });
    await savePack(packInput(pack));
    for (const request of requests) assert.equal(request.init.method, "PUT");
    assert.equal(JSON.parse(String(requests[0].init.body)).bio, "Biography");
    assert.equal(JSON.parse(String(requests[1].init.body)).id, pack.id);
    assert.equal(JSON.parse(String(requests[1].init.body)).defaultInstall, 1);
    await packAction(pack, "publish");
    assert.deepEqual(JSON.parse(String(requests.at(-1)!.init.body)), { id: pack.id });
    await packAction(pack, "offline");
    assert.deepEqual(JSON.parse(String(requests.at(-1)!.init.body)), { id: pack.id });
    await packAction(pack, "delete");
    assert.equal(requests.at(-1)!.url, `/admin/sticker/pack/delete/${pack.id}`);
    assert.equal(requests.at(-1)!.init.method, "DELETE");
    await page("pack", 2, 20);
    assert.equal(requests.at(-1)!.url, "/admin/sticker/pack/page?pageNo=2&pageSize=20");
    const file = new File([new Uint8Array([1, 2])], "image.png", { type: "image/png" });
    const make = draftBody({ mode: "make", file, authorId: pack.authorId, packId: pack.packId, name: pack.name, version: 2, key: "smile", defaultInstall: 1 });
    assert.deepEqual([...make.keys()].sort(), ["authorId", "defaultInstall", "file", "key", "name", "packId", "version"]);
    assert.equal(make.get("defaultInstall"), "1");
    assert.equal(draftBody({ mode: "make", file, authorId: pack.authorId }).get("defaultInstall"), "0");
    assert.deepEqual(JSON.parse(String(make.get("name"))), pack.name);
    await uploadDraft("make", make);
    const imported = draftBody({ mode: "import", authorId: pack.authorId, file, defaultInstall: 1 });
    assert.deepEqual([...imported.keys()].sort(), ["authorId", "file"]);
    const result = await uploadDraft("import", imported);
    assert.equal(result.defaultInstall, 1);
    assert.equal(result.coverImageUrl, pack.coverImageUrl);
    for (const request of requests.slice(-2)) {
      assert.equal(request.init.method, "POST");
      assert.ok(request.init.body instanceof FormData);
      assert.equal(new Headers(request.init.headers).has("Content-Type"), false);
    }
    for (const request of requests) {
      assert.ok(request.url.startsWith("/admin/sticker/"));
      assert.equal(request.init.credentials, "include");
      assert.equal(new Headers(request.init.headers).get("X-Neton-Csrf"), "1");
    }
  } finally { globalThis.fetch = original; }
});

test("write failures remain failures and are not automatically retried", async () => {
  const original = globalThis.fetch;
  let count = 0;
  globalThis.fetch = async () => { count++; return new Response(JSON.stringify({ code: 10004, message: "FORBIDDEN" }), { status: 403, headers: { "Content-Type": "application/json" } }); };
  try {
    await assert.rejects(savePack({ packId: "denied", authorId: "1", name: { en: "Denied" }, version: 1, defaultInstall: 0 }), (error: unknown) => (error as { kind: string }).kind === "forbidden");
    assert.equal(count, 1);
  } finally { globalThis.fetch = original; }
});
