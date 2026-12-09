import Link from "next/link";

import { AdminPageError } from "@/components/admin-page-error";
import {
  getHomePopupSettingsAdmin,
  isHomePopupSettingsClientMissing,
} from "@/lib/forms/home-popup-config";
import { createDefaultHomePopupSettings } from "@/lib/forms/home-popup-schema";
import { getFormFeatureErrorMessage, isPrismaTableMissingError } from "@/lib/forms/prisma-forms";
import { getSmtpSettingsWithPassword, isSmtpConfigured } from "@/lib/smtp/settings";
import { HomePopupSettingsEditor } from "@/modules/home-popup/home-popup-settings-editor";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminHomePopupPage() {
  const warnings: string[] = [];

  if (isHomePopupSettingsClientMissing()) {
    warnings.push(
      "Prisma client needs a refresh: run npm run db:generate from the repo root, then restart the dev server.",
    );
  }

  const smtp = await getSmtpSettingsWithPassword();
  if (!isSmtpConfigured(smtp)) {
    warnings.push(
      "SMTP is not configured — popup submissions will save but admin and user emails will not be sent.",
    );
  }

  let settings = createDefaultHomePopupSettings();
  let persistEnabled = !isHomePopupSettingsClientMissing();

  try {
    settings = await getHomePopupSettingsAdmin();
  } catch (err) {
    console.error("[admin/home-popup] load failed", err);
    if (isPrismaTableMissingError(err)) {
      warnings.push(
        "Database table not found: run npm run db:deploy from the repo root. You can preview defaults below.",
      );
      persistEnabled = false;
    } else {
      return (
        <AdminPageError
          title="Home popup settings could not load"
          message={getFormFeatureErrorMessage(err)}
        />
      );
    }
  }

  const smtpNotConfigured = !isSmtpConfigured(smtp);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Home popup form</h1>
        <p className="text-sm text-muted-foreground">
          Configure the multi-step popup shown on the homepage after a short delay. Confirmation emails to Gmail,
          Outlook, and Hotmail require SMTP to be configured with a matching From address — see{" "}
          <a href="/admin/smtp-settings" className="font-medium underline underline-offset-2">
            SMTP Settings
          </a>
          .
        </p>
      </div>

      {warnings.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-950 dark:text-amber-100">
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          {smtpNotConfigured ? (
            <p>
              <Link href="/admin/smtp-settings" className="font-medium underline underline-offset-2">
                Configure SMTP settings
              </Link>
              {" · "}
              <Link
                href="/admin/form-submissions/template"
                className="font-medium underline underline-offset-2"
              >
                Edit confirmation email template
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}

      <HomePopupSettingsEditor initial={settings} persistEnabled={persistEnabled} />
    </div>
  );
}
