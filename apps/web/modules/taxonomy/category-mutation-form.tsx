"use client";

import type { ComponentProps } from "react";
import { AdminServerForm } from "@/components/admin-server-form";
import { publishCategoryCatalogChange } from "./use-live-category-catalog";

type Props = ComponentProps<typeof AdminServerForm>;

export function CategoryMutationForm(props: Props) {
  return <AdminServerForm {...props} afterSuccess={publishCategoryCatalogChange} />;
}
