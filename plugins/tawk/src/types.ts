/** Saved Tawk.to settings (admin: Plugins → Tawk.to live chat). */
export interface TawkSettings {
  /** Show the chat widget on the public site. */
  readonly enabled: boolean;
  /** Tawk.to property ID (24 hex characters), from Administration → Chat Widget → Direct Chat Link. */
  readonly propertyId: string;
  /** Tawk.to widget ID (for example "1j2k3l4m5" or "default"), the part after the property ID in that link. */
  readonly widgetId: string;
}
