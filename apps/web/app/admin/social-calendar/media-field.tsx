"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Info = { width?: number | null; height?: number | null };

const isVideo = (u: string) => /\.(mp4|mov|m4v|webm)(\?|$)/i.test(u);
const MIN_W = 400;
const MIN_H = 300;

/**
 * Media links for a post. The textarea stays the source of truth (name="mediaUrls"),
 * so pasted links keep working; uploads append to it, and the list below previews,
 * reorders and removes entries.
 */
export function MediaField({ defaultValue, disabled }: { defaultValue: string[]; disabled: boolean }) {
  const [text, setText] = useState(defaultValue.join("\n"));
  const [info, setInfo] = useState<Record<string, Info>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const urls = text
    .split(/\s+/)
    .map((u) => u.trim())
    .filter(Boolean);
  const setUrls = (list: string[]) => setText(list.join("\n"));
  const firstImage = urls.find((u) => !isVideo(u));
  const fi = firstImage ? info[firstImage] : undefined;
  const tooSmall = !!fi?.width && !!fi?.height && (fi.width < MIN_W || fi.height < MIN_H);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const bad = [...files].find((f) => !["image/jpeg", "image/png", "video/mp4"].includes(f.type));
    if (bad) {
      setError(`${bad.name}: only JPEG, PNG and MP4 files are accepted.`);
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      for (const f of files) fd.append("file", f);
      const res = await fetch("/api/admin/social-calendar/media", { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as {
        files?: { url: string; width: number | null; height: number | null }[];
        uploaded?: { url: string; width: number | null; height: number | null }[];
        error?: string;
      };
      const got = json.files ?? json.uploaded ?? [];
      if (got.length) {
        setInfo((m) => ({ ...m, ...Object.fromEntries(got.map((g) => [g.url, { width: g.width, height: g.height }])) }));
        setUrls([...urls, ...got.map((g) => g.url)]);
      }
      if (!res.ok) setError(json.error ?? (res.status === 413 ? "File too large for the server." : "Upload failed."));
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function move(i: number, d: -1 | 1) {
    const list = [...urls];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    setUrls(list);
  }

  return (
    <div className="space-y-2">
      <textarea
        id="sp-media"
        name="mediaUrls"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        disabled={disabled}
        className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
        placeholder="Upload files or paste https:// links, one per line"
      />
      {!disabled ? (
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,video/mp4" multiple hidden onChange={(e) => void upload(e.target.files)} />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}
            {busy ? "Uploading…" : "Upload images or video"}
          </Button>
          <span className="text-xs text-muted-foreground">JPEG or PNG up to 10 MB, MP4 up to 100 MB.</span>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {tooSmall ? (
        <p className="text-sm text-amber-800">
          The first image is {fi?.width}×{fi?.height}. Google Business Profile needs at least {MIN_W}×{MIN_H}.
        </p>
      ) : null}
      {urls.length ? (
        <ul className="grid gap-2 sm:grid-cols-3">
          {urls.map((u, i) => (
            <li key={`${u}-${i}`} className="overflow-hidden rounded-md border bg-muted/30">
              <div className="flex aspect-video items-center justify-center bg-muted">
                {isVideo(u) ? (
                  <video src={u} className="h-full w-full object-cover" muted preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={u}
                    alt=""
                    className="h-full w-full object-cover"
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      setInfo((m) => (m[u]?.width ? m : { ...m, [u]: { width: el.naturalWidth, height: el.naturalHeight } }));
                    }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-1 px-2 py-1 text-xs">
                <span className="truncate text-muted-foreground">
                  {i + 1}. {info[u]?.width ? `${info[u]!.width}×${info[u]!.height}` : isVideo(u) ? "video" : "image"}
                </span>
                {!disabled ? (
                  <span className="flex shrink-0">
                    <button type="button" className="p-1 hover:text-foreground" onClick={() => move(i, -1)} aria-label="Move up">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="p-1 hover:text-foreground" onClick={() => move(i, 1)} aria-label="Move down">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="p-1 text-red-700" onClick={() => setUrls(urls.filter((_, k) => k !== i))} aria-label="Remove">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
