"use client";
import * as React from "react";
import { Button, Select } from "@neton/application-front-kit";
import { ApiError, backendBaseUrl, CSRF_HEADER } from "@neton/application-front-runtime/client";
import { useT } from "@neton/application-front-runtime/i18n";
import { coverResourceId, root, type Pack } from "./api";
import { ErrorLine, useErrors } from "./ui";

export async function resourceBlob(id: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(`${backendBaseUrl()}${root}/resource/get/${encodeURIComponent(id)}`, {
    credentials: "include", headers: { [CSRF_HEADER]: "1" }, signal, cache: "no-store",
  });
  if (!response.ok) throw new ApiError(response.status === 401 ? "unauthorized" : response.status === 403 ? "forbidden" : "server", `HTTP ${response.status}`, { status: response.status });
  const type = response.headers.get("Content-Type")?.split(";")[0].trim();
  if (type !== "image/png" && type !== "image/webp") throw new ApiError("invalid_response", "INVALID_RESOURCE_RESPONSE");
  return response.blob();
}
function ImagePreview({ id, alt, compact = false }: { id: string; alt: string; compact?: boolean }) {
  const t = useT("sticker"), errors = useErrors();
  const [url, setUrl] = React.useState<string | null>(null), [error, setError] = React.useState<unknown>(null), [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    const timeout = setTimeout(() => controller.abort(new Error("timeout")), 20_000);
    setUrl(null); setError(null);
    resourceBlob(id, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
    }).catch(cause => { if (!controller.signal.aborted || controller.signal.reason?.message === "timeout") setError(cause); }).finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id, attempt]);
  return <div className="space-y-3">
    <ErrorLine text={errors.text(error)} />
    {error ? <Button variant="outline" onClick={() => setAttempt(n => n + 1)}>{t("retry")}</Button> : url ? <img src={url} alt={alt} loading="lazy" onError={() => setError(new ApiError("invalid_response", "INVALID_RESOURCE_RESPONSE"))} style={{ maxWidth: compact ? 64 : "100%", maxHeight: compact ? 64 : 288, width: "auto", height: "auto", objectFit: "scale-down" }} className="mx-auto" /> : <p role="status">{t("loading")}</p>}
  </div>;
}
export function PackCover({ pack, compact = false }: { pack: Pack; compact?: boolean }) {
  const t = useT("sticker");
  if (!pack.coverImageUrl) return <span className="text-xs">{t("noCover")}</span>;
  const id = coverResourceId(pack.coverImageUrl);
  return id ? <ImagePreview key={id} id={id} alt={t("cover")} compact={compact} /> : <ErrorLine text={t("invalidCover")} />;
}
export function PackPreview({ pack }: { pack: Pack }) {
  const t = useT("sticker");
  const [selected, setSelected] = React.useState(pack.coverId ?? pack.stickers[0]?.stickerId ?? "");
  const sticker = pack.stickers.find(item => item.stickerId === selected) ?? pack.stickers[0];
  return <div className="space-y-4">
    <PackCover pack={pack} />
    <p>{t("defaultInstall")}: {t(pack.defaultInstall === 1 ? "defaultInstallOn" : "defaultInstallOff")}</p>
    {sticker ? <>
    <Select value={sticker.stickerId} onChange={e => setSelected(e.target.value)} aria-label={t("preview")}>
      {pack.stickers.map(item => <option key={item.stickerId} value={item.stickerId}>{item.key} ({item.stickerId})</option>)}
    </Select>
    <ImagePreview key={sticker.stickerId} id={sticker.stickerId} alt={sticker.key} />
    <p className="text-xs">{sticker.mimeType} · {sticker.width} × {sticker.height}</p>
    </> : <p>{t("noStickers")}</p>}
    <p className="text-xs">{t("imageConstraints")}</p>
    <p className="text-xs">{t("animationServerCheck")}</p>
  </div>;
}
