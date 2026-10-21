"use client";
import { Button, Field, Input, Select } from "@neton/application-front-kit";
import { apiFetch } from "@neton/application-front-runtime/client";
import { usePermission, useQuery } from "@neton/application-front-runtime/client-context";
import { useT } from "@neton/application-front-runtime/i18n";
import { keys, root, type Author } from "./api";
import { ErrorLine, useErrors } from "./ui";

import { type NameRow } from "./forms";
export { nameRows, namesMap, type NameRow } from "./forms";
export function NamesField({ rows, onChange, error }: { rows: NameRow[]; onChange: (rows: NameRow[]) => void; error?: string }) {
  const t = useT("sticker");
  return <Field label={t("names")} error={error}>
    <div className="space-y-2">{rows.map((row, index) => <div key={index} className="flex flex-wrap gap-2">
      <Input aria-label={t("locale")} required className="w-28" value={row.locale} onChange={e => onChange(rows.map((r, i) => i === index ? { ...r, locale: e.target.value } : r))} />
      <Input aria-label={t("name")} required className="min-w-32 flex-1" value={row.value} onChange={e => onChange(rows.map((r, i) => i === index ? { ...r, value: e.target.value } : r))} />
      <Button type="button" variant="ghost" disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, i) => i !== index))}>{t("removeLocale")}</Button>
    </div>)}<Button type="button" variant="outline" onClick={() => onChange([...rows, { locale: "", value: "" }])}>{t("addLocale")}</Button></div>
  </Field>;
}
export function AuthorSelect({ value, onChange, error, disabled = false }: { value: string; onChange: (id: string) => void; error?: string; disabled?: boolean }) {
  const t = useT("sticker"), errors = useErrors(), allowed = usePermission("sticker:author:query");
  const query = useQuery({ queryKey: [...keys.authors, "simple-list"], enabled: allowed,
    queryFn: ({ signal }) => apiFetch<Author[]>(`${root}/author/simple-list`, { signal }) });
  if (!allowed) return <ErrorLine text={t("authorPermission")} />;
  return <Field label={t("authorId")} error={error}>
    <Select required value={value} disabled={disabled || query.isPending || !!query.error} onChange={e => onChange(e.target.value)} aria-label={t("authorId")}>
      <option value="" disabled>{t(query.isPending ? "loading" : "selectAuthor")}</option>
      {(query.data ?? []).map(author => <option key={author.id} value={author.id} disabled={author.status !== 1}>{author.name} ({author.id})</option>)}
    </Select>
    <ErrorLine text={errors.text(query.error)} />
    {query.error && <Button type="button" variant="outline" onClick={() => query.refetch()}>{t("retry")}</Button>}
    {!query.isPending && !query.error && !query.data?.length && <p>{t("noAuthors")}</p>}
  </Field>;
}
