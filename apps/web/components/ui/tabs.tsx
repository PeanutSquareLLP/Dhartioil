"use client";

/* eslint-disable react/prop-types -- Radix-style tabs; props are fully typed with TypeScript */
import * as React from "react";
import { cn } from "@/lib/utils";

type TabsContextValue = {
  value: string;
  setValue: (v: string) => void;
};

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("Tabs components must be used within <Tabs>");
  return ctx;
}

type TabsProps = {
  defaultValue?: string;
  value?: string;
  onValueChange?: (v: string) => void;
  className?: string;
  children: React.ReactNode;
};

function Tabs({ defaultValue = "", value: valueProp, onValueChange, className, children }: TabsProps) {
  const [inner, setInner] = React.useState(defaultValue);
  const controlled = valueProp !== undefined;
  const value = controlled ? valueProp : inner;
  const setValue = React.useCallback(
    (v: string) => {
      if (!controlled) setInner(v);
      onValueChange?.(v);
    },
    [controlled, onValueChange],
  );

  const store = React.useMemo(() => ({ value, setValue }), [value, setValue]);

  return (
    <TabsContext.Provider value={store}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

const TabsList = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} role="tablist" className={cn("inline-flex items-center gap-1", className)} {...props} />
  ),
);
TabsList.displayName = "TabsList";

type TabsTriggerProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  value: string;
};

const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ className, value: triggerValue, type = "button", onClick, ...props }, ref) => {
    const { value, setValue } = useTabsContext();
    const selected = value === triggerValue;
    return (
      <button
        ref={ref}
        type={type}
        role="tab"
        aria-selected={selected}
        data-state={selected ? "active" : "inactive"}
        className={className}
        onClick={(e) => {
          setValue(triggerValue);
          onClick?.(e);
        }}
        {...props}
      />
    );
  },
);
TabsTrigger.displayName = "TabsTrigger";

type TabsContentProps = React.HTMLAttributes<HTMLDivElement> & {
  value: string;
};

const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  ({ className, value: panelValue, children, ...props }, ref) => {
    const { value } = useTabsContext();
    const active = value === panelValue;
    return (
      <div
        ref={ref}
        role="tabpanel"
        aria-hidden={!active}
        data-state={active ? "active" : "inactive"}
        className={cn(!active && "hidden", className)}
        {...props}
      >
        {children}
      </div>
    );
  },
);
TabsContent.displayName = "TabsContent";

export { Tabs, TabsList, TabsTrigger, TabsContent };
