export type NameRow = { locale: string; value: string };
export function nameRows(names: Record<string, string> = {}): NameRow[] {
  return Object.keys(names).length ? Object.entries(names).map(([locale, value]) => ({ locale, value })) : [{ locale: "zh-CN", value: "" }, { locale: "en", value: "" }];
}
export function namesMap(rows: NameRow[]): Record<string, string> {
  const result: Record<string, string> = Object.create(null);
  for (const row of rows) {
    const locale = row.locale.trim(), value = row.value.trim();
    if (!locale || !value || Object.hasOwn(result, locale)) throw new Error("INVALID_NAMES");
    try { Intl.getCanonicalLocales(locale); } catch { throw new Error("INVALID_NAMES"); }
    result[locale] = value;
  }
  if (!Object.keys(result).length) throw new Error("INVALID_NAMES");
  return result;
}
