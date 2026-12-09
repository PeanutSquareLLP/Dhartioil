"use client";

import type { ReactNode } from "react";

type Props = {
  /** Full-width bar under admin nav */
  topBar: ReactNode;
  /** Main editor column */
  editor: ReactNode;
  /** Right sidebar (document / SEO) */
  sidebar: ReactNode;
};

/**
 * WordPress Gutenberg–style chrome: top bar + wide canvas + fixed right rail.
 * Content-type agnostic — wire fields via children.
 */
export function EditorShell({ topBar, editor, sidebar }: Props) {
  return (
    <div className="-mx-4 -mt-6 flex min-h-[calc(100vh-5rem)] flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm md:-mx-6">
      {topBar}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-[min(60vh,520px)] min-w-0 flex-1 overflow-y-auto border-border bg-background lg:min-h-0 lg:border-r">
          {editor}
        </div>
        <aside className="w-full shrink-0 border-t border-border bg-muted/15 lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="max-h-[45vh] overflow-y-auto lg:max-h-none lg:h-full">{sidebar}</div>
        </aside>
      </div>
    </div>
  );
}
