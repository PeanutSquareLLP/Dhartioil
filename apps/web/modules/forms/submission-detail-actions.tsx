"use client";

import Link from "next/link";
import { FormSubmissionStatus } from "@repo/db";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deleteSubmissionAction, setSubmissionStatusAction } from "./submissions-admin-actions";

type Props = {
  id: string;
  name: string;
  status: FormSubmissionStatus;
};

export function SubmissionDetailActions({ id, name, status }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href="/admin/form-submissions">Back to list</Link>
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          const next = status === "UNREAD" ? FormSubmissionStatus.READ : FormSubmissionStatus.UNREAD;
          startTransition(async () => {
            try {
              await setSubmissionStatusAction(id, next);
              toast.success("Status updated");
              router.refresh();
            } catch {
              toast.error("Failed to update status");
            }
          });
        }}
      >
        Mark as {status === "UNREAD" ? "read" : "unread"}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Delete submission from ${name}?`)) return;
          startTransition(async () => {
            try {
              await deleteSubmissionAction(id);
              toast.success("Deleted");
              router.push("/admin/form-submissions");
            } catch {
              toast.error("Failed to delete");
            }
          });
        }}
      >
        Delete
      </Button>
    </div>
  );
}
