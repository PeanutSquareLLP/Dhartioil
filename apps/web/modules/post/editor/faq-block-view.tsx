"use client";

import type { NodeViewProps } from "@tiptap/react";
import { NodeViewContent, NodeViewWrapper } from "@tiptap/react";
import { Eye, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMediaInsert } from "@/components/media-library";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function pmText(node: NodeViewProps["node"], index: number): string {
  const pc = node.content.childCount;
  if (index < 0 || index >= pc) return "";
  return node.content.child(index).textContent;
}

export function FaqBlockView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const imageUrl = String(node.attrs.imageUrl ?? "");
  const { openForInsert } = useMediaInsert();
  const [previewOpen, setPreviewOpen] = useState(false);
  const q = pmText(node, 0);
  const a = pmText(node, 1);

  return (
    <NodeViewWrapper className="group/my-faq mb-4">
      <Card className="overflow-hidden shadow-sm">
        <div className="flex items-center justify-end gap-0.5 border-b bg-muted/30 px-2 py-1.5">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled aria-label="AI optimize FAQ">
                    <Sparkles className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>AI FAQ assist — coming soon</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-emerald-700" title="Preview" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" title="Remove FAQ" onClick={() => deleteNode()}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {imageUrl ? (
          <div className="border-b bg-muted/20 px-4 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" className="mx-auto max-h-40 max-w-full rounded-md object-contain" />
          </div>
        ) : null}

        <NodeViewContent className="px-4 py-3 text-sm leading-relaxed [&>p:first-child]:mb-2 [&>p:first-child]:mt-0 [&>p:first-child]:font-semibold [&>p:first-child]:text-foreground [&>p]:my-2 [&>p]:min-h-[1.25rem]" />

        <div className="flex flex-wrap gap-2 border-t bg-muted/10 px-4 py-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              openForInsert((url) => {
                updateAttributes({ imageUrl: url });
              })
            }
          >
            Add image
          </Button>
          {imageUrl ? (
            <Button type="button" variant="outline" size="sm" onClick={() => updateAttributes({ imageUrl: "" })}>
              Remove image
            </Button>
          ) : null}
        </div>
      </Card>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>FAQ preview</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <div className="font-semibold">Question</div>
              <p className="text-muted-foreground">{q || "…"}</p>
            </div>
            <div>
              <div className="font-semibold">Answer</div>
              <p className="whitespace-pre-wrap text-muted-foreground">{a || "…"}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </NodeViewWrapper>
  );
}
