import { cn } from "@/lib/utils";

type Props = {
  id?: string;
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
};

export function MarketingSection({ id, title, description, children, className }: Props) {
  return (
    <section id={id} className={cn("mx-auto max-w-5xl px-4 py-16", className)}>
      {title ? (
        <header className="mb-8 max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
          {description ? <p className="text-muted-foreground">{description}</p> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
