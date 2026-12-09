import * as dharti from "@/modules/themes/dharti/pages/blog-post";
import { themePage } from "@/modules/themes/route";

export const dynamic = "force-dynamic";

const page = themePage({ dharti });

export const generateMetadata = page.generateMetadata;
export default page.Page;
