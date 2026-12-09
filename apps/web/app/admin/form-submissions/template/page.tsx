import { AdminBackLink } from "@/components/admin-back-link";
import { AdminPageError } from "@/components/admin-page-error";
import {
  getDefaultConfirmationEmailTemplate,
  getFormConfirmationEmailTemplate,
  isConfirmationEmailTemplateClientMissing,
} from "@/lib/forms/confirmation-email-template";
import { getFormFeatureErrorMessage, isPrismaTableMissingError } from "@/lib/forms/prisma-forms";
import { ConfirmationEmailTemplateEditor } from "@/modules/forms/confirmation-email-template-editor";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function FormConfirmationEmailTemplatePage() {
  const warnings: string[] = [];

  if (isConfirmationEmailTemplateClientMissing()) {
    warnings.push(
      "Prisma client needs a refresh: run npm run db:generate from the repo root, then restart the dev server.",
    );
  }

  let template = getDefaultConfirmationEmailTemplate();
  let persistEnabled = !isConfirmationEmailTemplateClientMissing();

  try {
    template = await getFormConfirmationEmailTemplate();
  } catch (err) {
    console.error("[admin/form-submissions/template] load failed", err);
    if (isPrismaTableMissingError(err)) {
      warnings.push(
        "Database table not found: run npm run db:deploy from the repo root. You can preview the default template below.",
      );
      persistEnabled = false;
    } else {
      return (
        <AdminPageError
          title="Email template could not load"
          message={getFormFeatureErrorMessage(err)}
        />
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/form-submissions" label="Back to Form Submissions" />
        <h1 className="text-2xl font-semibold tracking-tight">Email template</h1>
        <p className="text-sm text-muted-foreground">
          Manage the confirmation email sent to users after consultation or contact form submissions.
          Saved changes apply to all new outgoing emails automatically.
        </p>
      </div>

      {warnings.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          {warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      ) : null}

      <ConfirmationEmailTemplateEditor initial={template} persistEnabled={persistEnabled} />
    </div>
  );
}
