export type GoogleJobsSettings = {
  /** Output JobPosting markup and add jobs to the sitemap. */
  enabled: boolean;
  orgName: string;
  /** Company website or profile URL (schema.org sameAs). */
  orgSameAs: string;
  /** Absolute URL, or a site path such as /logo.png, for the company logo. */
  orgLogo: string;
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  /** ISO 3166-1 alpha-2 country code, e.g. IN. */
  addressCountry: string;
  /** Countries remote applicants may live in (comma separated ISO codes). */
  remoteCountries: string[];
  /** validThrough = last update + this many days, because jobs have no closing date. */
  defaultValidityDays: number;
  /** Send URL_UPDATED / URL_DELETED to the Google Indexing API. Off by default. */
  indexingEnabled: boolean;
};

/** Job fields the plugin understands. Map your own job model onto this. */
export type GoogleJobInput = {
  slug: string;
  title: string;
  /** HTML or plain text. Plain text is converted to paragraphs. */
  description: string;
  /** e.g. "Full-time", "Part time", "Contract", "Internship", "Remote". */
  type?: string | null;
  /** Free-text location, e.g. "Ahmedabad", "Remote", "Ahmedabad / Remote". */
  location?: string | null;
  department?: string | null;
  experience?: string | null;
  datePosted: Date | string;
  updatedAt?: Date | string | null;
  /** Explicit closing date, when the job model has one. */
  validThrough?: Date | string | null;
  /** Only published, open jobs get markup. */
  published: boolean;
  closed?: boolean;
  salary?: {
    currency: string;
    minValue?: number | null;
    maxValue?: number | null;
    value?: number | null;
    unitText?: "HOUR" | "DAY" | "WEEK" | "MONTH" | "YEAR";
  } | null;
};

export type JobPostingJsonLd = Record<string, unknown> & {
  "@context": "https://schema.org/";
  "@type": "JobPosting";
};

export type IndexingNotificationType = "URL_UPDATED" | "URL_DELETED";

export type IndexingResult = {
  ok: boolean;
  url: string;
  type: IndexingNotificationType;
  status?: number;
  error?: string;
  at: string;
};
