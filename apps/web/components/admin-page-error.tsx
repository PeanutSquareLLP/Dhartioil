import Link from "next/link";

import { Button } from "@/components/ui/button";

type Props = {
  title: string;
  message: string;
};

export function AdminPageError({ title, message }: Props) {
  return (
    <div className="max-w-xl space-y-4 rounded-xl border border-destructive/30 bg-destructive/5 p-6">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="secondary" size="sm">
          <Link href="/admin">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
