import { prisma } from "@repo/db";

import { requireAdmin } from "@/lib/require-admin";
import { ChangePasswordForm } from "@/modules/admin-profile/change-password-form";
import { EditProfileForm } from "@/modules/admin-profile/edit-profile-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminProfilePage() {
  const session = await requireAdmin();

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Update your account details and password.
        </p>
      </div>

      <div className="rounded-xl border bg-card p-6">
        <div className="mb-4">
          <h2 className="text-lg font-medium tracking-tight">Edit profile</h2>
          <p className="text-sm text-muted-foreground">Your display name and login email.</p>
        </div>
        <EditProfileForm
          key={`${user.name ?? ""}:${user.email}`}
          name={user.name ?? ""}
          email={user.email}
        />
      </div>

      <div className="rounded-xl border bg-card p-6">
        <div className="mb-4">
          <h2 className="text-lg font-medium tracking-tight">Change password</h2>
          <p className="text-sm text-muted-foreground">
            Enter your current password, then choose a new one.
          </p>
        </div>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
