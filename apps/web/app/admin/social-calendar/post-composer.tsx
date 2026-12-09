import { GBP_CTA_TYPES, zernioPlatformLabel, ZERNIO_PLATFORMS, type SocialPostOptions } from "@peanutsquare/plugin-zernio/server";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSocialPostAction } from "./actions";
import { MediaField } from "./media-field";

type Account = { zernioAccountId: string; platform: string; username: string | null; displayName: string | null };

export type ComposerValues = {
  id?: string;
  title: string;
  content: string;
  mediaUrls: string[];
  targetIds: string[];
  options: SocialPostOptions;
  scheduledForLocal: string;
};

const field = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const select = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const CTA_LABEL: Record<string, string> = {
  LEARN_MORE: "Learn more",
  BOOK: "Book",
  ORDER: "Order online",
  SHOP: "Buy",
  SIGN_UP: "Sign up",
  CALL: "Call now",
};

export function PostComposer({
  accounts,
  values,
  timezone,
  disabled,
}: {
  accounts: Account[];
  values: ComposerValues;
  timezone: string;
  disabled: boolean;
}) {
  const order = new Map(ZERNIO_PLATFORMS.map((p, i) => [p.key, i]));
  const sorted = [...accounts].sort((a, b) => (order.get(a.platform) ?? 99) - (order.get(b.platform) ?? 99));
  const gbp = values.options.gbp;
  const selected = new Set(values.targetIds);

  return (
    <form action={saveSocialPostAction} className="space-y-6">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <fieldset disabled={disabled} className="space-y-6">
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div className="space-y-1.5">
            <Label htmlFor="sp-title">Internal title (optional)</Label>
            <Input id="sp-title" name="title" defaultValue={values.title} maxLength={191} placeholder="e.g. Morbi ceramic ERP – weekly tip" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-content">Post text</Label>
            <textarea id="sp-content" name="content" defaultValue={values.content} rows={7} className={field} required />
            <p className="text-xs text-muted-foreground">Google Business Profile allows 1,500 characters, X 280, Bluesky 300. Include hashtags in the text.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-media">Images and video</Label>
            <MediaField defaultValue={values.mediaUrls} disabled={disabled} />
            <p className="text-xs text-muted-foreground">Instagram, TikTok, YouTube and Pinterest need media. Google Business Profile uses the first image only (JPEG/PNG, at least 400×300).</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sp-when">Publish at ({timezone})</Label>
            <Input id="sp-when" name="scheduledFor" type="datetime-local" defaultValue={values.scheduledForLocal} className="max-w-xs" />
          </div>
        </section>

        <section className="space-y-3 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Channels</h2>
          {sorted.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {sorted.map((a) => (
                <label key={a.zernioAccountId} className="flex items-start gap-2 rounded-md border px-3 py-2 text-sm">
                  <input type="checkbox" name="target" value={a.zernioAccountId} defaultChecked={selected.has(a.zernioAccountId)} className="mt-1" />
                  <span>
                    <span className="font-medium">{zernioPlatformLabel(a.platform)}</span>
                    <span className="block text-xs text-muted-foreground">{a.displayName ?? a.username ?? a.zernioAccountId}</span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No channels connected yet. <a href="/admin/accounts" className="underline">Connect one</a> first; you can still save a draft.
            </p>
          )}
        </section>

        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div>
            <h2 className="font-semibold">Google Business Profile options</h2>
            <p className="text-xs text-muted-foreground">Used only when a Google Business Profile channel is ticked.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="gbp-topic">Post type</Label>
              <select id="gbp-topic" name="gbpTopicType" defaultValue={gbp?.topicType ?? "STANDARD"} className={select}>
                <option value="STANDARD">Update (local post)</option>
                <option value="EVENT">Event</option>
                <option value="OFFER">Offer</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gbp-cta">Button</Label>
              <select id="gbp-cta" name="gbpCtaType" defaultValue={gbp?.ctaType ?? ""} className={select}>
                <option value="">No button</option>
                {GBP_CTA_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {CTA_LABEL[c] ?? c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gbp-url">Button link (https)</Label>
              <Input id="gbp-url" name="gbpCtaUrl" defaultValue={gbp?.ctaUrl ?? ""} placeholder="https://sas.peanutsquare.com/morbi" />
            </div>
          </div>
          <details className="rounded-md border px-3 py-2" open={gbp?.topicType === "EVENT" || gbp?.topicType === "OFFER"}>
            <summary className="cursor-pointer text-sm font-medium">Event or offer details</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="gbp-ev-title">Event / offer title</Label>
                <Input id="gbp-ev-title" name="gbpEventTitle" defaultValue={gbp?.eventTitle ?? ""} maxLength={58} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gbp-ev-start">Starts</Label>
                <Input id="gbp-ev-start" name="gbpEventStart" type="datetime-local" defaultValue={gbp?.eventStart ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gbp-ev-end">Ends</Label>
                <Input id="gbp-ev-end" name="gbpEventEnd" type="datetime-local" defaultValue={gbp?.eventEnd ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gbp-coupon">Coupon code (offers)</Label>
                <Input id="gbp-coupon" name="gbpOfferCoupon" defaultValue={gbp?.offerCouponCode ?? ""} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="gbp-redeem">Redeem link (offers, https)</Label>
                <Input id="gbp-redeem" name="gbpOfferUrl" defaultValue={gbp?.offerRedeemUrl ?? ""} />
              </div>
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="gbp-terms">Terms (offers)</Label>
                <Input id="gbp-terms" name="gbpOfferTerms" defaultValue={gbp?.offerTerms ?? ""} />
              </div>
            </div>
          </details>
          <div className="space-y-1.5">
            <Label htmlFor="gbp-loc">Location id (only if the account manages several)</Label>
            <Input id="gbp-loc" name="gbpLocationId" defaultValue={gbp?.locationId ?? ""} placeholder="locations/1234567890" className="max-w-sm" />
          </div>
        </section>

        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="font-semibold">LinkedIn</h2>
          <Label htmlFor="li-org">Post as company page (optional)</Label>
          <Input id="li-org" name="linkedinOrganizationUrn" defaultValue={values.options.linkedinOrganizationUrn ?? ""} placeholder="urn:li:organization:123456" className="max-w-sm" />
          <p className="text-xs text-muted-foreground">Leave blank to use the page or profile chosen when the LinkedIn channel was connected.</p>
        </section>

        {!disabled ? <Button type="submit">{values.id ? "Save changes (back to draft)" : "Save draft"}</Button> : null}
      </fieldset>
    </form>
  );
}
