import { apiFetch, apiWrite } from "@neton/application-front-runtime/client";

// Wire contract: privchat-application-module-sticker/docs/API.md.
export interface PageData<T> { list: T[]; total: number; page: number; size: number; totalPages: number }
export interface Author { id: string; name: string; bio: string; status: 0 | 1 }
export interface Pack {
  id: string;
  packId: string;
  authorId: string;
  name: Record<string, string>;
  version: number;
  publicationState: 1 | 2 | 3;
  stickers: Sticker[];
  coverId: string | null;
  createdAt: number;
  coverImageUrl: string | null;
  defaultInstall: 0 | 1;
}
export interface Sticker { stickerId: string; key: string; emoji: string; width: number; height: number; mimeType: string; size: number; imageUrl: string }
export type AuthorInput = Omit<Author, "id"> & { id?: string };
export type PackInput = Pick<Pack, "packId" | "authorId" | "name" | "version" | "defaultInstall"> & { id?: string };
export function packInput(pack?: Pack): PackInput {
  return pack
    ? { id: pack.id, packId: pack.packId, authorId: pack.authorId, name: pack.name, version: pack.version, defaultInstall: pack.defaultInstall }
    : { packId: "", authorId: "", name: {}, version: 1, defaultInstall: 0 };
}

// Admin DTOs return only this private resource route. Never forward cookies to arbitrary cover URLs.
export function coverResourceId(url: string): string | null {
  const match = /^\/admin\/sticker\/resource\/get\/([1-9][0-9]*)$/.exec(url);
  return match?.[0] === url ? match[1] : null;
}
export type PackAction = "publish" | "offline" | "delete";
export const root = "/admin/sticker";
export const keys = { authors: ["sticker", "authors"] as const, packs: ["sticker", "packs"] as const };
export function page<T>(resource: "author" | "pack", pageNo: number, pageSize: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ pageNo: String(pageNo), pageSize: String(pageSize) });
  return apiFetch<PageData<T>>(`${root}/${resource}/page?${query}`, { signal });
}
export function saveAuthor(input: AuthorInput) {
  return apiWrite<Author>(`${root}/author/${input.id ? "update" : "create"}`, input.id ? "PUT" : "POST", input);
}
export function savePack(input: PackInput) {
  return apiWrite<Pack>(`${root}/pack/${input.id ? "update" : "create"}`, input.id ? "PUT" : "POST", input);
}
export function deleteAuthor(id: string) {
  return apiWrite(`${root}/author/delete/${encodeURIComponent(id)}`, "DELETE");
}
export function packAction(pack: Pack, action: PackAction) {
  return action === "delete"
    ? apiWrite(`${root}/pack/delete/${encodeURIComponent(pack.id)}`, "DELETE")
    : apiWrite(`${root}/pack/${action}`, "POST", { id: pack.id });
}
export function uploadDraft(mode: "import" | "make", body: FormData) {
  return apiFetch<Pack>(`${root}/pack/${mode}`, {
    method: "POST", body, timeoutMs: 120_000,
  });
}
export function canEditPack(pack: Pack) { return pack.publicationState === 1; }
export function canAct(pack: Pack, action: PackAction) {
  if (action === "offline") return pack.publicationState === 2;
  if (action === "publish") return pack.publicationState === 1 && pack.stickers.length > 0;
  return pack.publicationState === 1;
}

export interface UploadInput { mode: "import" | "make"; authorId: string; file: File; packId?: string; name?: Record<string, string>; version?: number; key?: string; defaultInstall?: 0 | 1 }
export function draftBody(input: UploadInput): FormData {
  const body = new FormData();
  body.set("file", input.file); body.set("authorId", input.authorId.trim());
  if (input.mode === "make") {
    body.set("packId", input.packId ?? ""); body.set("name", JSON.stringify(input.name));
    body.set("version", String(input.version)); body.set("key", input.key ?? "");
    body.set("defaultInstall", String(input.defaultInstall ?? 0));
  }
  return body;
}
