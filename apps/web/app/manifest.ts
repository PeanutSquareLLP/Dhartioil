import type { MetadataRoute } from "next";

/** Web app manifest for Dharti Industries. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dharti Industries — House of Bhumi",
    short_name: "Dharti Industries",
    description: "Pure Saurashtra groundnut oil crafted in Gondal, Gujarat.",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#c8653f",
    icons: [
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    ],
  };
}
