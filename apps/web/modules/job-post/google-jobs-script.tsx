import { serializeJsonLd } from "@peanutsquare/plugin-google-jobs";
import { getJobPostingJsonLd } from "@/lib/plugins/google-jobs-host";

/** Outputs schema.org JobPosting JSON-LD when the google-jobs plugin is on and the job is open. */
export async function GoogleJobPostingScript({ slug }: { slug: string }) {
  const ld = await getJobPostingJsonLd(slug);
  if (!ld) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ld) }} />;
}
