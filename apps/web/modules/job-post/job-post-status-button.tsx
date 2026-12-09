"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { PublishStatus } from "@repo/db";

import { Button } from "@/components/ui/button";
import { setJobPostStatusAction } from "./job-post.actions";

type Props = {
  jobId: string;
  status: PublishStatus;
  size?: "sm" | "default";
};

export function JobPostStatusButton({ jobId, status, size = "sm" }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const isPublished = status === PublishStatus.PUBLISHED;
  const nextStatus = isPublished ? PublishStatus.ARCHIVED : PublishStatus.PUBLISHED;
  const label = isPublished ? "Deactivate" : "Publish";

  return (
    <Button
      type="button"
      size={size}
      variant={isPublished ? "outline" : "default"}
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          try {
            await setJobPostStatusAction({ id: jobId, status: nextStatus });
            toast.success(isPublished ? "Job deactivated" : "Job published");
            router.refresh();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to update status");
          }
        });
      }}
    >
      {pending ? "Saving…" : label}
    </Button>
  );
}
