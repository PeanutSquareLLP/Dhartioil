import * as dharti from "@/modules/themes/dharti/pages/blog-post";
import { cmsEnabled } from "@/lib/cms-enabled";
import { themePage } from "@/modules/themes/route";

export const dynamic = "force-dynamic";

const page = themePage(cmsEnabled ? { dharti } : {});

export const generateMetadata = page.generateMetadata;
export default page.Page;
