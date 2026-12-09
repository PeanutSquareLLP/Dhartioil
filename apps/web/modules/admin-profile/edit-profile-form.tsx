"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { runWithAdminToast } from "@/lib/admin-mutation";
import { updateProfileAction } from "@/modules/admin-profile/admin-profile.actions";

type EditProfileFormProps = {
  name: string;
  email: string;
};

export function EditProfileForm({ name, email }: EditProfileFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4"
      data-pending={pending ? "true" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          let succeeded = false;
          await runWithAdminToast({ success: "Profile updated" }, async () => {
            await updateProfileAction(fd);
            succeeded = true;
          });
          if (succeeded) {
            router.refresh();
          }
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={name} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={email}
          autoComplete="email"
          required
        />
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
