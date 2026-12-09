import type { ThemeBrand } from "../types";

export const dhartiBrand: ThemeBrand = {
  siteName: "Dharti Industries — House of Bhumi",
  productName: "Bhumi Groundnut Oil",
  legalName: "Dharti Industries",
  logo: {
    src: "/themes/dharti/logo.png",
    alt: "Dharti Industries",
    width: 260,
    height: 63,
  },
  footerLogo: {
    src: "/themes/dharti/logo.png",
    alt: "Dharti Industries",
    width: 260,
    height: 63,
  },
  adminLogo: {
    src: "/themes/dharti/logo.png",
    alt: "Dharti CMS",
    width: 260,
    height: 63,
  },
  colors: {
    primary: "#c8653f",
    primaryHover: "#a85231",
    primaryLight: "#fdf9ee",
  },
  ogImage: "/favicon.ico",
  ogImageDir: "/og",
  publicAssetPrefixes: ["/themes/", "/src/assets/", "/uploads/"],
  stylesheets: [],
};
