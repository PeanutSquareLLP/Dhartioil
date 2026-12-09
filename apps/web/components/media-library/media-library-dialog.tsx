"use client";

import type { MediaAssetRow } from "@repo/db";
import { ImageIcon, Loader2, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectAsset: (url: string, meta?: { alt?: string; id?: string }) => void;
};

const IMAGE_UPLOAD_ERROR = "Only JPG, JPEG, PNG, WEBP, GIF, and SVG are accepted.";

function isAcceptedImage(file: File): boolean {
  const name = file.name.toLowerCase();
  const allowedExt = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"];
  const allowedMime = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
  const extOk = allowedExt.some((ext) => name.endsWith(ext));
  const mimeOk = file.type === "" || allowedMime.includes(file.type);
  return extOk && mimeOk;
}

function parseUrlFolder(url: string): { year?: string; month?: string; day?: string } {
  const m = url.match(/^\/uploads\/(\d{4})\/(\d{2})\/(\d{2})\//);
  if (!m) return {};
  return { year: m[1], month: m[2], day: m[3] };
}

export function MediaLibraryDialog({ open, onOpenChange, onSelectAsset }: Props) {
  const [items, setItems] = useState<MediaAssetRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [year, setYear] = useState<string | undefined>();
  const [month, setMonth] = useState<string | undefined>();
  const [day, setDay] = useState<string | undefined>();
  const [selected, setSelected] = useState<MediaAssetRow | null>(null);
  const [altEdit, setAltEdit] = useState("");
  const [titleEdit, setTitleEdit] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "30",
        ...(debouncedSearch ? { q: debouncedSearch } : {}),
        ...(year ? { year } : {}),
        ...(month ? { month } : {}),
        ...(day ? { day } : {}),
      });
      const res = await fetch(`/api/admin/media?${qs}`);
      if (!res.ok) throw new Error("Failed to load");
      const data = (await res.json()) as { items: MediaAssetRow[]; total: number };
      setItems(data.items);
      setTotal(data.total);
    } catch {
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, year, month, day]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!selected) {
      setAltEdit("");
      setTitleEdit("");
      return;
    }
    setAltEdit(selected.alt);
    setTitleEdit(selected.title);
  }, [selected]);

  const patchMeta = async () => {
    if (!selected) return;
    if (altEdit === selected.alt && titleEdit === selected.title) return;
    await fetch(`/api/admin/media/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alt: altEdit, title: titleEdit }),
    });
    void load();
  };

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!isAcceptedImage(file)) {
      toast.error(IMAGE_UPLOAD_ERROR);
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(body?.error || "Upload failed");
        return;
      }
      const row = (await res.json()) as MediaAssetRow;
      setSelected(row);
      setPage(1);
      await load();
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const clearFolder = () => {
    setYear(undefined);
    setMonth(undefined);
    setDay(undefined);
    setPage(1);
  };

  const setFolderFromItem = (it: MediaAssetRow) => {
    const f = parseUrlFolder(it.url);
    setYear(f.year);
    setMonth(f.month);
    setDay(f.day);
    setPage(1);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-lg">Media library</DialogTitle>
          <p className="text-sm text-muted-foreground">Uploads are stored under /uploads/YYYY/MM/DD/ for SEO-friendly URLs.</p>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-3 md:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by filename…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="max-w-xs"
              />
              <label className="inline-flex cursor-pointer items-center gap-2">
                <span className="inline-flex h-9 items-center rounded-md border border-input bg-secondary px-3 text-sm font-medium hover:bg-secondary/80">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Upload
                </span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,.jpg,.jpeg,.png,.webp,.gif,.svg" className="sr-only" onChange={onUpload} disabled={uploading} />
              </label>
              <Button type="button" variant="outline" size="sm" onClick={clearFolder}>
                All dates
              </Button>
            </div>
            <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
              <span>Folder:</span>
              {year ? (
                <button type="button" className="rounded bg-muted px-2 py-0.5 hover:bg-muted/80" onClick={() => setDay(undefined)}>
                  {year}
                  {month ? `/${month}` : ""}
                  {day ? `/${day}` : ""}
                </button>
              ) : (
                <span>All</span>
              )}
            </div>

            <ScrollArea className="h-[min(52vh,480px)] rounded-md border">
              {loading ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 p-2 sm:grid-cols-3 md:grid-cols-4">
                  {items.map((it) => (
                    <div
                      key={it.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelected(it)}
                      onDoubleClick={() => onSelectAsset(it.url, { alt: it.alt, id: it.id })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(it);
                        }
                      }}
                      className={`group flex cursor-pointer flex-col overflow-hidden rounded-md border text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        selected?.id === it.id ? "border-primary ring-2 ring-primary/30" : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="relative aspect-square bg-muted">
                        {it.mime.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={it.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <ImageIcon className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="truncate px-1.5 py-1 text-xs text-muted-foreground" title={it.originalName}>
                        {it.originalName}
                      </div>
                      <button
                        type="button"
                        className="px-1.5 pb-1 text-[10px] text-primary hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolderFromItem(it);
                        }}
                      >
                        Same folder
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">
                {total} file{total === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={page * 30 >= total} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </div>

          <div className="w-full shrink-0 space-y-3 border-t pt-3 md:w-72 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div className="text-sm font-medium">Attachment details</div>
            {selected ? (
              <>
                <div className="space-y-1 text-xs break-all text-muted-foreground">{selected.url}</div>
                <div className="space-y-2">
                  <Label htmlFor="ml-alt">Alt text (SEO)</Label>
                  <Input id="ml-alt" value={altEdit} onChange={(e) => setAltEdit(e.target.value)} onBlur={() => void patchMeta()} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ml-title">Title</Label>
                  <Input id="ml-title" value={titleEdit} onChange={(e) => setTitleEdit(e.target.value)} onBlur={() => void patchMeta()} />
                </div>
                <Button type="button" className="w-full" onClick={() => onSelectAsset(selected.url, { alt: altEdit, id: selected.id })}>
                  Insert into content
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Select a file to edit alt/title or insert.</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
