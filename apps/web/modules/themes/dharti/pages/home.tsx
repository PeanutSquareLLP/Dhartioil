import type { Metadata } from "next";
import { DhartiHomeClient } from "./home-client";

export const metadata: Metadata = {
  title: {
    absolute: "Dharti Industries — House of Bhumi | Pure Groundnut Oil",
  },
  description:
    "Pure Saurashtra groundnut oil crafted in Gondal, Gujarat. Available in 1 L PET bottles, 5 L & 15 L jerry cans, and 15 L / 15 kg tins.",
};

export default function DhartiHomePage() {
  return <DhartiHomeClient />;
}
