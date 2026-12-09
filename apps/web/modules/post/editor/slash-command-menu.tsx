"use client";

import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { SlashCommandItem } from "./slash-command-items";

export type SlashCommandMenuProps = Pick<
  SuggestionProps<SlashCommandItem>,
  "items" | "command" | "editor" | "range" | "clientRect" | "query"
>;

export type SlashCommandMenuHandle = {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
};

function positionMenu(el: HTMLElement, clientRect: (() => DOMRect | null) | null | undefined) {
  const rect = clientRect?.();
  if (!rect) {
    el.style.visibility = "hidden";
    return;
  }
  el.style.visibility = "visible";
  el.style.position = "fixed";
  el.style.zIndex = "50";
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const margin = 8;
  const w = el.offsetWidth || 280;
  const h = el.offsetHeight || 320;
  let top = rect.bottom + 4;
  let left = rect.left;
  if (left + w + margin > vw) {
    left = Math.max(margin, vw - w - margin);
  }
  if (top + h + margin > vh) {
    top = Math.max(margin, rect.top - h - 4);
  }
  el.style.top = `${top}px`;
  el.style.left = `${left}px`;
}

export const SlashCommandMenu = forwardRef<SlashCommandMenuHandle, SlashCommandMenuProps>(function SlashCommandMenu(
  { items, command, clientRect, query },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items]);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    positionMenu(el, clientRect);
    const ro = new ResizeObserver(() => positionMenu(el, clientRect));
    ro.observe(el);
    return () => ro.disconnect();
  }, [clientRect, items, selectedIndex]);

  useEffect(() => {
    const onScroll = () => {
      const el = rootRef.current;
      if (el) positionMenu(el, clientRect);
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [clientRect]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const selectItem = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      command(item);
    },
    [items, command],
  );

  useImperativeHandle(
    ref,
    () => ({
      onKeyDown: ({ event }: SuggestionKeyDownProps) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSelectedIndex((i) => (items.length === 0 ? 0 : (i + 1) % items.length));
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setSelectedIndex((i) => (items.length === 0 ? 0 : (i - 1 + items.length) % items.length));
          return true;
        }
        if (event.key === "Enter") {
          if (items.length === 0) return false;
          event.preventDefault();
          selectItem(selectedIndex);
          return true;
        }
        return false;
      },
    }),
    [selectedIndex, items, selectItem],
  );

  if (items.length === 0) {
    return (
      <div
        ref={rootRef}
        className="min-w-[220px] max-h-[min(420px,65vh)] overflow-hidden rounded-md border border-zinc-200 bg-white p-2 text-sm text-zinc-600 shadow-lg dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
      >
        No blocks match “{query}”.
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className="min-w-[240px] max-h-[min(420px,65vh)] overflow-y-auto rounded-md border border-zinc-200 bg-white py-1 text-sm text-foreground shadow-lg dark:border-zinc-700 dark:bg-zinc-950"
      role="listbox"
      aria-label="Insert block"
    >
      <div ref={listRef} className="flex flex-col">
        {items.map((item, index) => {
          const Icon = item.icon;
          const active = index === selectedIndex;
          return (
            <button
              key={item.title}
              type="button"
              role="option"
              aria-selected={active}
              data-index={index}
              className={cn(
                "flex w-full items-start gap-2 px-2 py-1.5 text-left transition-colors",
                active ? "bg-primary text-primary-foreground" : "hover:bg-zinc-100 dark:hover:bg-zinc-800",
              )}
              onMouseEnter={() => setSelectedIndex(index)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectItem(index)}
            >
              <span
                className={cn(
                  "mt-0.5 shrink-0",
                  active ? "text-primary-foreground" : "text-zinc-500 dark:text-zinc-400",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium leading-tight">{item.title}</span>
                <span
                  className={cn(
                    "block text-xs leading-snug",
                    active ? "text-primary-foreground/90" : "text-zinc-500 dark:text-zinc-400",
                  )}
                >
                  {item.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
