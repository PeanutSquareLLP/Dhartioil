"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { deletePostAction } from "./post.actions";

type Props = {
  postId: string;
  title: string;
};

export function AdminPostTrashButton({ postId, title }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      className="text-destructive hover:underline disabled:opacity-50"
      disabled={pending}
      onClick={async () => {
        const label = title.trim() || "this post";
        if (!window.confirm(`Permanently delete “${label}”? This cannot be undone.`)) return;
        setPending(true);
        try {
          const r = await runWithAdminToast({ success: "Post deleted" }, () => deletePostAction(postId));
          if (r !== undefined) router.refresh();
        } finally {
          setPending(false);
        }
      }}
    >
      Trash
    </button>
  );
}
