"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { HomePopupSettingsInput } from "@/lib/forms/home-popup-schema";
import { homePopupSettingsSchema } from "@/lib/forms/home-popup-schema";

import { saveHomePopupSettingsAction } from "./home-popup.actions";
import { HomePopupStepsList } from "./home-popup-step-editor";

type HomePopupSettingsEditorProps = {
  initial: HomePopupSettingsInput;
  persistEnabled: boolean;
};

export function HomePopupSettingsEditor({
  initial,
  persistEnabled,
}: HomePopupSettingsEditorProps) {
  const [settings, setSettings] = useState<HomePopupSettingsInput>(initial);
  const [isPending, startTransition] = useTransition();

  const updateSettings = useCallback((patch: Partial<HomePopupSettingsInput>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSave = () => {
    const parsed = homePopupSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      toast.error("Please fix validation errors before saving.");
      return;
    }

    startTransition(async () => {
      const result = await saveHomePopupSettingsAction(parsed.data);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Home popup settings saved.");
    });
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">General</h2>
          <p className="text-sm text-muted-foreground">
            Control when the popup appears on the homepage and what visitors see after submitting.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg border px-4 py-3 sm:col-span-2">
            <div>
              <Label htmlFor="home-popup-enabled">Enable popup</Label>
              <p className="text-xs text-muted-foreground">Show the multi-step popup on the homepage.</p>
            </div>
            <input
              id="home-popup-enabled"
              type="checkbox"
              className="size-4 accent-[#0072bc]"
              checked={settings.enabled}
              onChange={(e) => updateSettings({ enabled: e.target.checked })}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="home-popup-delay">Delay (seconds)</Label>
            <Input
              id="home-popup-delay"
              type="number"
              min={0}
              max={300}
              value={settings.delaySeconds}
              onChange={(e) => updateSettings({ delaySeconds: Number(e.target.value) || 0 })}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border px-4 py-3">
            <div>
              <Label htmlFor="home-popup-once">Show once per session</Label>
              <p className="text-xs text-muted-foreground">
                When off, the popup appears again after every page reload.
              </p>
            </div>
            <input
              id="home-popup-once"
              type="checkbox"
              className="size-4 accent-[#0072bc]"
              checked={settings.showOncePerSession}
              onChange={(e) => updateSettings({ showOncePerSession: e.target.checked })}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="home-popup-success-title">Success title</Label>
            <Input
              id="home-popup-success-title"
              value={settings.successTitle}
              onChange={(e) => updateSettings({ successTitle: e.target.value })}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="home-popup-success-message">Success message</Label>
            <Textarea
              id="home-popup-success-message"
              value={settings.successMessage}
              onChange={(e) => updateSettings({ successMessage: e.target.value })}
              rows={3}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="home-popup-consent mt-4">Consent checkbox label</Label>
            <Input
              id="home-popup-consent"
              value={settings.consentLabel}
              onChange={(e) => updateSettings({ consentLabel: e.target.value })}
              disabled={!persistEnabled || isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="home-popup-submit">Submit button label</Label>
            <Input
              id="home-popup-submit"
              value={settings.submitLabel}
              onChange={(e) => updateSettings({ submitLabel: e.target.value })}
              disabled={!persistEnabled || isPending}
            />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Steps</h2>
          <p className="text-sm text-muted-foreground">
            Edit titles and descriptions for steps 1–4 (option tabs) and step 5 (contact form).
          </p>
        </div>
        <HomePopupStepsList
          steps={settings.steps}
          onChange={(steps) => updateSettings({ steps })}
          disabled={!persistEnabled || isPending}
        />
      </section>

      <div className="flex justify-end">
        <Button type="button" onClick={handleSave} disabled={!persistEnabled || isPending}>
          {isPending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
