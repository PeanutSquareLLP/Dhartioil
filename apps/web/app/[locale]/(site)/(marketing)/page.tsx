import * as dharti from "@/modules/themes/dharti/pages/home";
import { themePage } from "@/modules/themes/route";

const page = themePage({ dharti });

export const generateMetadata = page.generateMetadata;
export default page.Page;
