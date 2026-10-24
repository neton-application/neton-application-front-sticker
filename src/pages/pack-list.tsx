"use client";
import * as React from "react";
import { Button, DataTable, Drawer, Field, Input, PageHeader, type DataColumn } from "@neton/application-front-kit";
import { useMutation, usePermission, useQuery, useQueryClient } from "@neton/application-front-runtime/client-context";
import { useLocale, useT } from "@neton/application-front-runtime/i18n";
import { canAct, canEditPack, draftBody, keys, packAction, packInput, page, savePack, uploadDraft, type Pack, type PackAction, type PackInput } from "../lib/api";
import { AuthorSelect, NamesField, nameRows, namesMap, type NameRow } from "../lib/fields";
import { PackCover, PackPreview } from "../lib/preview";
import { StickerImageError, validateStickerImage } from "../lib/image-validation";
import { ErrorLine, Pager, useErrors, usePaging } from "../lib/ui";

interface Editor { input: PackInput; names: NameRow[] }
interface Upload { mode: "import" | "make"; authorId: string; packId: string; names: NameRow[]; version: number; key: string; file: File | null; defaultInstall: 0 | 1 }

export default function PackPage() {
  const t = useT("sticker"), { locale } = useLocale(), errors = useErrors(), qc = useQueryClient(), paging = usePaging();
  const canQueryAuthors = usePermission("sticker:author:query");
  const canRead = usePermission("sticker:pack:query"), canCreate = usePermission("sticker:pack:create"), canUpdate = usePermission("sticker:pack:update");
  const canImport = usePermission("sticker:pack:import"), canMake = usePermission("sticker:pack:make");
  const canPublish = usePermission("sticker:pack:publish"), canOffline = usePermission("sticker:pack:offline"), canDelete = usePermission("sticker:pack:delete");
  const permitted = (action: PackAction) => action === "publish" ? canPublish : action === "offline" ? canOffline : canDelete;
  const [editor, setEditor] = React.useState<Editor | null>(null);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [upload, setUpload] = React.useState<Upload | null>(null);
  const [preview, setPreview] = React.useState<Pack | null>(null);
  const [action, setAction] = React.useState<{ pack: Pack; type: PackAction } | null>(null);
  const query = useQuery({ queryKey: [...keys.packs, paging.pageNo, paging.pageSize], enabled: canRead,
    queryFn: ({ signal }) => page<Pack>("pack", paging.pageNo, paging.pageSize, signal) });
  const refresh = () => qc.invalidateQueries({ queryKey: keys.packs });
  const save = useMutation({ mutationFn: savePack, onSuccess: async () => { setEditor(null); await refresh(); } });
  const perform = useMutation({ mutationFn: (value: { pack: Pack; type: PackAction }) => packAction(value.pack, value.type), onSuccess: async () => { setAction(null); await refresh(); } });
  const send = useMutation({ mutationFn: async (value: Upload) => {
    if (!value.file) throw new Error("FILE_REQUIRED");
    if (value.mode === "make") await validateStickerImage(value.file);
    const body = draftBody({ ...value, file: value.file, name: value.mode === "make" ? namesMap(value.names) : undefined });
    return uploadDraft(value.mode, body);
  }, onSuccess: async () => { setUpload(null); await refresh(); } });
  const uploadError = send.error instanceof StickerImageError ? t(send.error.code) : errors.text(send.error);
  const openEditor = (pack?: Pack) => {
    save.reset(); setLocalError(null);
    setEditor({ input: packInput(pack), names: nameRows(pack?.name) });
  };
  const openUpload = (mode: Upload["mode"], pack?: Pack) => {
    send.reset(); setLocalError(null); setUpload({ mode, authorId: pack?.authorId ?? "", packId: pack?.packId ?? "", names: nameRows(pack?.name), version: pack?.version ?? 1, key: "", file: null, defaultInstall: pack?.defaultInstall ?? 0 });
  };
  const changeUpload = (patch: Partial<Upload>) => { if (upload && !send.isPending) { send.reset(); setLocalError(null); setUpload({ ...upload, ...patch }); } };
  const columns: DataColumn<Pack>[] = [
    { key: "cover", header: t("cover"), cell: r => <PackCover pack={r} compact /> },
    { key: "name", header: t("name"), cell: r => <div><strong>{r.name[locale] ?? r.name[locale.split("-")[0]] ?? Object.values(r.name)[0] ?? r.packId}</strong><div className="text-xs">{r.packId}</div></div> },
    { key: "author", header: t("authorId"), cell: r => r.authorId },
    { key: "version", header: t("version"), cell: r => r.version },
    { key: "status", header: t("status"), cell: r => t(`state.${r.publicationState}`) },
    { key: "defaultInstall", header: t("defaultInstall"), cell: r => t(r.defaultInstall === 1 ? "defaultInstallOn" : "defaultInstallOff") },
    { key: "count", header: t("count"), cell: r => new Intl.NumberFormat(locale).format(r.stickers.length) },
    { key: "bytes", header: t("bytes"), cell: r => new Intl.NumberFormat(locale).format(r.stickers.reduce((sum, sticker) => sum + sticker.size, 0)) },
    { key: "actions", header: t("actions"), cell: r => <div className="flex flex-wrap gap-2">
      {canUpdate && canEditPack(r) && <Button variant="outline" onClick={() => openEditor(r)}>{t("edit")}</Button>}
      {canEditPack(r) && r.stickers.length === 0 && canMake && <Button variant="outline" onClick={() => openUpload("make", r)}>{t("make")}</Button>}
      {canEditPack(r) && r.stickers.length === 0 && canImport && <Button variant="outline" onClick={() => openUpload("import", r)}>{t("import")}</Button>}
      <Button variant="outline" onClick={() => setPreview(r)}>{t("preview")}</Button>
      {(["publish", "offline", "delete"] as const).map(type => permitted(type) && canAct(r, type) && <Button key={type} variant="ghost" onClick={() => { perform.reset(); setAction({ pack: r, type }); }}>{t(type)}</Button>)}
    </div> },
  ];
  if (!canRead) return <ErrorLine text={t("forbidden")} />;
  return <div className="space-y-4">
    <PageHeader eyebrow={t("menu./sticker")} title={t("packs")} description={t("adminOnly")} actions={<>
      <Button variant="outline" onClick={() => query.refetch()}>{t("retry")}</Button>
      {canImport && <Button variant="outline" onClick={() => openUpload("import")}>{t("import")}</Button>}
      {canMake && <Button variant="outline" onClick={() => openUpload("make")}>{t("make")}</Button>}
      {canCreate && <Button onClick={() => openEditor()}>{t("createDraft")}</Button>}
    </>} />
    <p className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 text-sm">{t("lifecycleHint")}</p>
    <DataTable columns={columns} rows={query.data?.list ?? []} rowKey={r => r.id} loading={query.isPending} error={errors.text(query.error)} />
    <Pager paging={paging} total={query.data?.total ?? 0} loading={query.isFetching} />
    <Drawer open={!!editor} onClose={() => { if (!save.isPending) setEditor(null); }} title={t(editor?.input.id ? "edit" : "createDraft")}>
      {editor && <form onSubmit={e => {
        e.preventDefault(); if (save.isPending || !canQueryAuthors || !(editor.input.id ? canUpdate : canCreate)) return;
        let name: Record<string, string>;
        try {
          name = namesMap(editor.names);
        } catch { setLocalError(t("invalidNames")); return; }
        setLocalError(null); save.mutate({ ...editor.input, name });
      }}>
        <fieldset disabled={save.isPending} className="space-y-4">
          <ErrorLine text={localError ?? errors.text(save.error)} />
          <Field label={t("packId")} error={errors.fields(save.error).packId}><Input required readOnly={!!editor.input.id} value={editor.input.packId} onChange={e => setEditor({ ...editor, input: { ...editor.input, packId: e.target.value } })} /></Field>
          <AuthorSelect disabled={!!editor.input.id} value={editor.input.authorId} onChange={authorId => setEditor({ ...editor, input: { ...editor.input, authorId } })} error={errors.fields(save.error).authorId} />
          <Field label={t("version")} error={errors.fields(save.error).version}><Input type="number" min={1} step={1} required readOnly={!!editor.input.id} value={editor.input.version} onChange={e => setEditor({ ...editor, input: { ...editor.input, version: Number(e.target.value) } })} /></Field>
          <NamesField rows={editor.names} onChange={names => setEditor({ ...editor, names })} error={errors.fields(save.error).name} />
          <Field label={t("defaultInstall")} error={errors.fields(save.error).defaultInstall}>
            <input type="checkbox" aria-label={t("defaultInstall")} checked={editor.input.defaultInstall === 1} onChange={e => setEditor({ ...editor, input: { ...editor.input, defaultInstall: e.target.checked ? 1 : 0 } })} />
          </Field>
          <p className="text-xs">{t("defaultInstallHint")}</p>
          <p className="text-xs">{t("namesHint")}</p>
          <Button type="submit" disabled={!canQueryAuthors || !editor.input.authorId || !(editor.input.id ? canUpdate : canCreate)}>{t("save")}</Button>
        </fieldset>
      </form>}
    </Drawer>
    <Drawer open={!!upload} onClose={() => { if (!send.isPending) setUpload(null); }} title={t(upload?.mode ?? "import")}>
      {upload && <form onSubmit={e => { e.preventDefault(); if (!send.isPending && canQueryAuthors && upload.file && (upload.mode === "import" ? canImport : canMake)) { if (upload.mode === "make") { try { namesMap(upload.names); } catch { setLocalError(t("invalidNames")); return; } } setLocalError(null); send.mutate(upload); } }}>
        <fieldset disabled={send.isPending} className="space-y-4">
          <p>{t(upload.mode === "import" ? "importHint" : "makeHint")}</p>
          <p className="text-sm">{t("imageConstraints")}</p>
          <p className="text-xs">{t("animationServerCheck")}</p>
          {upload.packId && upload.mode === "import" && <><p>{t("fillDraft", { packId: upload.packId, version: upload.version })}</p><p>{t("defaultInstall")}: {t(upload.defaultInstall === 1 ? "defaultInstallOn" : "defaultInstallOff")}</p></>}
          {upload.mode === "import" && <p className="text-sm">{t("importDefaultHint")}</p>}
          <ErrorLine text={localError ?? uploadError} />
          <AuthorSelect value={upload.authorId} onChange={authorId => changeUpload({ authorId })} error={errors.fields(send.error).authorId} />
          {upload.mode === "make" && <>
            <Field label={t("packId")} error={errors.fields(send.error).packId}><Input required value={upload.packId} onChange={e => changeUpload({ packId: e.target.value })} /></Field>
            <NamesField rows={upload.names} onChange={names => changeUpload({ names })} error={errors.fields(send.error).name} />
            <p className="text-xs">{t("namesHint")}</p>
            <Field label={t("version")} error={errors.fields(send.error).version}><Input required type="number" min={1} step={1} value={upload.version} onChange={e => changeUpload({ version: Number(e.target.value) })} /></Field>
            <Field label={t("key")} error={errors.fields(send.error).key}><Input required value={upload.key} onChange={e => changeUpload({ key: e.target.value })} /></Field>
            <Field label={t("defaultInstall")} error={errors.fields(send.error).defaultInstall}>
              <input type="checkbox" aria-label={t("defaultInstall")} checked={upload.defaultInstall === 1} onChange={e => changeUpload({ defaultInstall: e.target.checked ? 1 : 0 })} />
            </Field>
            <p className="text-xs">{t("defaultInstallHint")}</p>
          </>}
          <Field label={t("file")} error={errors.fields(send.error).file}><Input type="file" required accept={upload.mode === "import" ? ".zip,application/zip" : "image/png,image/webp"} onChange={e => changeUpload({ file: e.target.files?.[0] ?? null })} /></Field>
          <p className="text-xs">{t("uploadHint")}</p>
          <Button type="submit" disabled={!canQueryAuthors || !upload.authorId || !upload.file || !(upload.mode === "import" ? canImport : canMake)}>{t(send.isPending ? "uploading" : "upload")}</Button>
        </fieldset>
      </form>}
    </Drawer>
    <Drawer open={!!preview} onClose={() => setPreview(null)} title={t("preview")}>
      {preview && <PackPreview pack={preview} />}
    </Drawer>
    <Drawer open={!!action} onClose={() => { if (!perform.isPending) setAction(null); }} title={t(action?.type ?? "confirm")}>
      {action && <div className="space-y-4"><p>{action.pack.packId} · {action.pack.version}</p><p>{t("defaultInstall")}: {t(action.pack.defaultInstall === 1 ? "defaultInstallOn" : "defaultInstallOff")}</p><p>{t(`${action.type}Hint`)}</p><ErrorLine text={errors.text(perform.error)} />
        <Button disabled={perform.isPending || !permitted(action.type) || !canAct(action.pack, action.type)} onClick={() => { if (permitted(action.type) && canAct(action.pack, action.type)) perform.mutate(action); }}>{t("confirm")}</Button></div>}
    </Drawer>
  </div>;
}
