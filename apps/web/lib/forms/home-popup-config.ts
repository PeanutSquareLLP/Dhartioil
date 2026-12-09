import { prisma } from "@repo/db";

import {
  createDefaultHomePopupSettings,
  parseHomePopupSettings,
  type HomePopupPublicConfig,
  type HomePopupSettingsInput,
  type PopupSelection,
} from "./home-popup-schema";
import { isPrismaTableMissingError } from "./prisma-forms";

const SETTINGS_ID = "default";
export const HOME_POPUP_CONFIG_TAG = "home-popup-config";

type HomePopupSettingsClient = {
  findUnique: (args: { where: { id: string } }) => Promise<{
    enabled: boolean;
    delaySeconds: number;
    showOncePerSession: boolean;
    successTitle: string;
    successMessage: string;
    consentLabel: string;
    submitLabel: string;
    steps: unknown;
  } | null>;
  upsert: (args: {
    where: { id: string };
    create: Record<string, unknown>;
    update: Record<string, unknown>;
  }) => Promise<unknown>;
};

export function getHomePopupSettingsClient(): HomePopupSettingsClient | null {
  const client = prisma as unknown as {
    homePopupFormSettings?: HomePopupSettingsClient;
  };
  const delegate = client.homePopupFormSettings;
  if (!delegate?.findUnique || !delegate?.upsert) return null;
  return delegate;
}

export function isHomePopupSettingsClientMissing(): boolean {
  return getHomePopupSettingsClient() === null;
}

function rowToSettings(row: {
  enabled: boolean;
  delaySeconds: number;
  showOncePerSession: boolean;
  successTitle: string;
  successMessage: string;
  consentLabel: string;
  submitLabel: string;
  steps: unknown;
}): HomePopupSettingsInput {
  return parseHomePopupSettings({
    enabled: row.enabled,
    delaySeconds: row.delaySeconds,
    showOncePerSession: row.showOncePerSession,
    successTitle: row.successTitle,
    successMessage: row.successMessage,
    consentLabel: row.consentLabel,
    submitLabel: row.submitLabel,
    steps: row.steps,
  });
}

export async function getHomePopupSettingsAdmin(): Promise<HomePopupSettingsInput> {
  const delegate = getHomePopupSettingsClient();
  if (!delegate) return createDefaultHomePopupSettings();

  try {
    const row = await delegate.findUnique({ where: { id: SETTINGS_ID } });
    if (!row) return createDefaultHomePopupSettings();
    return rowToSettings(row);
  } catch (err) {
    if (isPrismaTableMissingError(err)) return createDefaultHomePopupSettings();
    throw err;
  }
}

export async function upsertHomePopupSettings(input: HomePopupSettingsInput): Promise<void> {
  const delegate = getHomePopupSettingsClient();
  if (!delegate) {
    throw new Error("Home popup settings are not available. Run db:generate and db:deploy.");
  }

  const data = {
    enabled: input.enabled,
    delaySeconds: input.delaySeconds,
    showOncePerSession: input.showOncePerSession,
    successTitle: input.successTitle,
    successMessage: input.successMessage,
    consentLabel: input.consentLabel,
    submitLabel: input.submitLabel,
    steps: input.steps,
  };

  await delegate.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...data },
    update: data,
  });
}

/** Fresh read — no unstable_cache so admin delaySeconds applies immediately. */
export async function getHomePopupPublicConfig(): Promise<HomePopupPublicConfig | null> {
  const settings = await getHomePopupSettingsAdmin();
  if (!settings.enabled) return null;
  return settings;
}

export function formatPopupSelectionsMessage(selections: PopupSelection[]): string {
  const lines = selections.map((selection, index) => {
    const label = selection.label?.trim() || selection.optionId;
    return `Step ${index + 1}: ${label}`;
  });
  return ["Home popup selections:", ...lines].join("\n");
}
