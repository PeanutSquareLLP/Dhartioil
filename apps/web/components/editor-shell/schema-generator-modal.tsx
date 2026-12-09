"use client";

import {
  createJsonLdBlockFromTemplate,
  CUSTOM_SCHEMA_TYPE_OPTIONS,
  parseSchemaDocument,
  SCHEMA_TEMPLATE_REGISTRY,
  type SchemaDocument,
  type SchemaTemplateContext,
} from "@repo/seo-workbench";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: unknown;
  onApply: (next: SchemaDocument) => void;
  templateContext: SchemaTemplateContext;
};

export function SchemaGeneratorModal({ open, onOpenChange, schema, onApply, templateContext }: Props) {
  const [tab, setTab] = useState<"templates" | "custom">("templates");
  const [search, setSearch] = useState("");
  const [customTypeSelect, setCustomTypeSelect] = useState<string>(CUSTOM_SCHEMA_TYPE_OPTIONS[0] ?? "Article");
  const [customTypeOther, setCustomTypeOther] = useState("");
  const [customJson, setCustomJson] = useState("");
  const [customErr, setCustomErr] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SCHEMA_TEMPLATE_REGISTRY;
    return SCHEMA_TEMPLATE_REGISTRY.filter((t) => t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
  }, [search]);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setTab("templates");
  }, [open]);

  const primeCustomJson = () => {
    const t = (customTypeSelect === "__other__" ? customTypeOther.trim() : customTypeSelect) || "Article";
    setCustomJson(
      JSON.stringify({ "@context": "https://schema.org", "@type": t, name: templateContext.title || "" }, null, 2),
    );
    setCustomErr("");
  };

  const handleUseTemplate = (typeId: string) => {
    const doc = parseSchemaDocument(schema);
    const block = createJsonLdBlockFromTemplate(typeId, templateContext);
    onApply({
      ...doc,
      graph: [...(doc.graph ?? []), block],
    });
    onOpenChange(false);
  };

  const handleApplyCustom = () => {
    setCustomErr("");
    let parsed: unknown;
    try {
      parsed = JSON.parse(customJson.trim() || "{}");
    } catch {
      setCustomErr("Invalid JSON.");
      return;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      setCustomErr("Enter a single JSON object.");
      return;
    }
    const o = parsed as Record<string, unknown>;
    if (!o["@type"]) {
      setCustomErr('Object must include a "@type" field.');
      return;
    }
    if (!o["@context"]) {
      o["@context"] = "https://schema.org";
    }
    const doc = parseSchemaDocument(schema);
    onApply({
      ...doc,
      customJsonLd: o,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Schema generator</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2 border-b pb-2">
          <Button type="button" size="sm" variant={tab === "templates" ? "default" : "outline"} onClick={() => setTab("templates")}>
            Schema templates
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "custom" ? "default" : "outline"}
            onClick={() => {
              setTab("custom");
              primeCustomJson();
            }}
          >
            Custom schema
          </Button>
        </div>

        {tab === "templates" ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Available schema types</p>
            <Input placeholder="Search types…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
            <div className="grid max-h-[55vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {filtered.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-md border p-2 text-sm shadow-sm transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="font-medium">{t.label}</div>
                    {t.description ? <div className="text-xs text-muted-foreground">{t.description}</div> : null}
                  </div>
                  <Button type="button" size="sm" variant="secondary" className="shrink-0" onClick={() => handleUseTemplate(t.id)}>
                    + Use
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Define one JSON-LD object. It is saved as <code className="rounded bg-muted px-1">customJsonLd</code> and merged last on
              the public page (after graph blocks, FAQ from content, and default article when applicable).
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Schema @type</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  value={customTypeSelect}
                  onChange={(e) => setCustomTypeSelect(e.target.value)}
                >
                  {CUSTOM_SCHEMA_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  <option value="__other__">Other…</option>
                </select>
              </div>
              {customTypeSelect === "__other__" ? (
                <div className="space-y-1">
                  <Label>Custom @type</Label>
                  <Input value={customTypeOther} onChange={(e) => setCustomTypeOther(e.target.value)} placeholder="Dataset" />
                </div>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label>JSON-LD object</Label>
              <Textarea rows={14} className="font-mono text-xs" value={customJson} onChange={(e) => setCustomJson(e.target.value)} spellCheck={false} />
            </div>
            {customErr ? <p className="text-sm text-destructive">{customErr}</p> : null}
            <Button type="button" onClick={handleApplyCustom}>
              Apply custom schema
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
