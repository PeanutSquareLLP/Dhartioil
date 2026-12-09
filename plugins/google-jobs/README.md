# @peanutsquare/plugin-google-jobs

Makes published jobs eligible for Google's job search results.

- `buildJobPostingJsonLd(job, settings, { siteUrl, url, directApply })` returns schema.org JobPosting JSON-LD, or `null` for drafts, closed or expired jobs and when the plugin is off.
- `validateJobPosting(ld)` checks Google's required properties.
- `serializeJsonLd(ld)` makes the JSON safe inside `<script type="application/ld+json">`.
- `publishUrlNotification(serviceAccount, url, "URL_UPDATED" | "URL_DELETED")` (from `/server`) calls the Google Indexing API. It never throws.

Settings: enable toggle, organisation name/logo/sameAs, default address, remote applicant countries, default validity days (used for `validThrough` when a job has no closing date), and the Indexing API toggle (off by default).

For the Indexing API, create a Google Cloud service account, enable the "Web Search Indexing API", and add the service account's email as an **Owner** of the site's Search Console property.
