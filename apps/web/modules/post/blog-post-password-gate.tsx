"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { unlockBlogPostWithPassword } from "./post-blog-password.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Props = {
  slug: string;
  title: string;
};

export function BlogPostPasswordGate({ slug, title }: Props) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <article className="mx-auto max-w-md space-y-6 px-4 py-16">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">This post is password protected.</p>
      </header>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          startTransition(async () => {
            const res = await unlockBlogPostWithPassword({ slug, password });
            if (!res.ok) {
              setError(res.error);
              toast.error(res.error);
              return;
            }
            toast.success("Unlocked");
            router.refresh();
          });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="post-pw">Password</Label>
          <Input
            id="post-pw"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={pending || !password.trim()}>
          {pending ? "Checking…" : "View post"}
        </Button>
      </form>
    </article>
  );
}
