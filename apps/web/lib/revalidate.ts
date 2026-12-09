import { revalidateTag } from "next/cache";

export function revalidateTags(tags: string[]) {
  for (const tag of tags) {
    if (tag) revalidateTag(tag, "default");
  }
}
