"use client";
import * as React from "react";
import { Button, DataTable, Drawer, Field, Input, PageHeader, Select, Textarea, type DataColumn } from "@neton/application-front-kit";
import { useMutation, usePermission, useQuery, useQueryClient } from "@neton/application-front-runtime/client-context";
import { useT } from "@neton/application-front-runtime/i18n";
import { deleteAuthor, keys, page, saveAuthor, type Author, type AuthorInput } from "../lib/api";
import { ErrorLine, Pager, useErrors, usePaging } from "../lib/ui";

export default function AuthorPage() {
  const t = useT("sticker"), errors = useErrors(), qc = useQueryClient(), paging = usePaging();
  const canRead = usePermission("sticker:author:query"), canCreate = usePermission("sticker:author:create");
  const canUpdate = usePermission("sticker:author:update"), canDelete = usePermission("sticker:author:delete");
  const [form, setForm] = React.useState<AuthorInput | null>(null);
  const [removing, setRemoving] = React.useState<Author | null>(null);
  const query = useQuery({ queryKey: [...keys.authors, paging.pageNo, paging.pageSize], enabled: canRead,
    queryFn: ({ signal }) => page<Author>("author", paging.pageNo, paging.pageSize, signal) });
  const save = useMutation({ mutationFn: saveAuthor, onSuccess: async () => { setForm(null); await qc.invalidateQueries({ queryKey: keys.authors }); } });
  const remove = useMutation({ mutationFn: deleteAuthor, onSuccess: async () => { setRemoving(null); await qc.invalidateQueries({ queryKey: keys.authors }); } });
  const columns: DataColumn<Author>[] = [
    { key: "name", header: t("name"), cell: r => <div><strong>{r.name}</strong><div className="text-xs">{r.id}</div></div> },
    { key: "description", header: t("description"), cell: r => r.bio },
    { key: "status", header: t("status"), cell: r => t(r.status === 1 ? "enabled" : "disabled") },
    { key: "actions", header: t("actions"), cell: r => <div className="flex gap-2">
      {canUpdate && <Button variant="outline" onClick={() => { save.reset(); setForm({ ...r }); }}>{t("edit")}</Button>}
      {canDelete && <Button variant="ghost" onClick={() => { remove.reset(); setRemoving(r); }}>{t("delete")}</Button>}
    </div> },
  ];
  if (!canRead) return <ErrorLine text={t("forbidden")} />;
  return <div className="space-y-4">
    <PageHeader eyebrow={t("menu./sticker")} title={t("authors")} description={t("adminOnly")} actions={<>
      <Button variant="outline" onClick={() => query.refetch()}>{t("retry")}</Button>
      {canCreate && <Button onClick={() => { save.reset(); setForm({ name: "", bio: "", status: 1 }); }}>{t("create")}</Button>}
    </>} />
    <DataTable columns={columns} rows={query.data?.list ?? []} rowKey={r => r.id} loading={query.isPending} error={errors.text(query.error)} />
    <Pager paging={paging} total={query.data?.total ?? 0} loading={query.isFetching} />
    <Drawer open={!!form} onClose={() => { if (!save.isPending) setForm(null); }} title={t(form?.id ? "edit" : "create")}>
      {form && <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!save.isPending && (form.id ? canUpdate : canCreate)) save.mutate(form); }}>
        <ErrorLine text={errors.text(save.error)} />
        <Field label={t("name")} error={errors.fields(save.error).name}><Input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label={t("description")} error={errors.fields(save.error).bio}><Textarea value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} /></Field>
        <Field label={t("status")} error={errors.fields(save.error).status}><Select value={form.status} onChange={e => setForm({ ...form, status: Number(e.target.value) as 0 | 1 })}><option value={1}>{t("enabled")}</option><option value={0}>{t("disabled")}</option></Select></Field>
        <Button type="submit" disabled={save.isPending || !(form.id ? canUpdate : canCreate)}>{t("save")}</Button>
      </form>}
    </Drawer>
    <Drawer open={!!removing} onClose={() => { if (!remove.isPending) setRemoving(null); }} title={t("delete")}>
      <div className="space-y-4"><p>{t("deleteAuthorHint", { name: removing?.name })}</p><ErrorLine text={errors.text(remove.error)} />
        <Button disabled={remove.isPending || !canDelete} onClick={() => removing && canDelete && remove.mutate(removing.id)}>{t("confirm")}</Button></div>
    </Drawer>
  </div>;
}
