"use client";

import type { JsonLdBlock } from "@repo/seo-workbench";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  block: JsonLdBlock | null;
  onSave: (data: Record<string, unknown>) => void;
};

export function SchemaBlockJsonDialog({ open, onOpenChange, block, onSave }: Props) {
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open && block) {
      setText(JSON.stringify(block.data, null, 2));
      setErr("");
    }
  }, [open, block]);

  const handleSave = () => {
    setErr("");
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setErr("Must be a JSON object.");
        return;
      }
      onSave(parsed as Record<string, unknown>);
      onOpenChange(false);
    } catch {
      setErr("Invalid JSON.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit schema block{block?.label ? `: ${block.label}` : ""}</DialogTitle>
        </DialogHeader>
        <Textarea rows={16} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        {err ? <p className="text-sm text-destructive">{err}</p> : null}
        <Button type="button" onClick={handleSave}>
          Save block
        </Button>
      </DialogContent>
    </Dialog>
  );
}
