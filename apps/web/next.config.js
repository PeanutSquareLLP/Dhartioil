import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import dotenv from "dotenv";

const isAppDir = process.cwd().endsWith("web") || fs.existsSync(path.join(process.cwd(), "next.config.js"));
const repoRoot = isAppDir ? path.resolve(process.cwd(), "..", "..") : process.cwd();
const appRoot = isAppDir ? process.cwd() : path.resolve(process.cwd(), "apps", "web");

for (const name of [".env", ".env.local"]) {
  const file = path.join(repoRoot, name);
  if (fs.existsSync(file)) {
    dotenv.config({ path: file, override: name === ".env.local" });
  }
}

import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

import { legacyRedirects } from './legacy-redirects.js';

/**
 * Site theme for this build (docs/THEMES.md). Defaults to "sas" on the sas-website branch.
 * It is inlined into server and client code through `env` below, so changing it needs a rebuild.
 */
const siteTheme = (process.env.SITE_THEME || "dharti").trim();
if (!/^[a-z0-9-]+$/.test(siteTheme) || !fs.existsSync(path.join(appRoot, "modules/themes", siteTheme, "theme.ts"))) {
  throw new Error(`SITE_THEME "${siteTheme}" has no theme at modules/themes/${siteTheme}/theme.ts. See docs/THEMES.md.`);
}

// Dynamically read case studies hidden status
function getCaseStudiesStatus() {
  const contentDir = path.resolve(appRoot, "modules/themes/peanutsquare/case-studies/content");
  const statusMap = {};
  if (!fs.existsSync(contentDir)) {
    return statusMap;
  }
  
  const files = fs.readdirSync(contentDir);
  for (const file of files) {
    if (file === "index.ts" || !file.endsWith(".ts")) continue;
    const filePath = path.join(contentDir, file);
    const content = fs.readFileSync(filePath, "utf8");
    
    // Extract slug
    const slugMatch = content.match(/"slug"\s*:\s*"([^"]+)"/) || content.match(/'slug'\s*:\s*'([^']+)'/);
    // Extract hidden
    const hiddenMatch = content.match(/"hidden"\s*:\s*(true|false)/) || content.match(/'hidden'\s*:\s*(true|false)/);
    
    if (slugMatch) {
      const slug = slugMatch[1];
      const hidden = hiddenMatch ? hiddenMatch[1] === "true" : false;
      statusMap[slug] = hidden;
    }
  }
  return statusMap;
}


/**
 * Security headers (SEC-01, SEC-02, SEC-08).
 *
 * CSP ships as Report-Only: browsers report violations to /api/csp-report but block nothing.
 * To tighten later: watch the server logs for "[csp-report]" for a week, add any missing
 * legitimate hosts below, then set CSP_ENFORCE=1 to send it as an enforcing
 * Content-Security-Policy header (start with the admin area if preferred).
 *
 * HSTS: max-age 1 year without preload. Set HSTS_DISABLED=1 to drop it (for example on a
 * staging host without HTTPS). The HTTP->HTTPS 301 on port 80 must be configured in nginx.
 */
const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net https://www.google.com https://www.gstatic.com https://www.recaptcha.net https://static.hotjar.com https://script.hotjar.com https://*.tawk.to https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.tawk.to",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com https://*.tawk.to",
  "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.google.com https://www.facebook.com https://connect.facebook.net https://*.hotjar.com https://*.hotjar.io wss://*.hotjar.com https://*.tawk.to wss://*.tawk.to",
  "frame-src 'self' https://www.google.com https://www.recaptcha.net https://www.googletagmanager.com https://www.facebook.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://*.tawk.to",
  "media-src 'self' blob: https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "report-uri /api/csp-report",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()",
  },
  {
    key: process.env.CSP_ENFORCE === "1" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
    value: cspDirectives,
  },
  ...(process.env.HSTS_DISABLED === "1"
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  env: {
    SITE_THEME: siteTheme,
  },
  // Typecheck runs first, in its own process, via the build script in package.json.
  // Next's in-build "Running TypeScript" step is skipped so it cannot start while the
  // Turbopack compile heap is still resident (that overlap was SIGKILL / exit 137 on a small host).
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Requests to /api pass through the proxy (security guard). Next buffers at most 10 MB by default
    // and cuts off larger bodies, which would break social calendar video uploads (MP4 up to 100 MB).
    proxyClientMaxBodySize: "110mb",
    // Default Next worker count is (CPU cores - 1). Cap it so a small self-hosted box
    // does not spawn a worker per core during `next build`. Override with NEXT_BUILD_CPUS.
    cpus: Math.max(1, Number(process.env.NEXT_BUILD_CPUS) || 2),
    workerThreads: false,
  },
  transpilePackages: [
    "@peanutsquare/plugin-recaptcha",
    "@peanutsquare/plugin-consent",
    "@peanutsquare/plugin-meta-capi",
    "@peanutsquare/plugin-marketing",
    "@peanutsquare/plugin-home-popup",
    "@peanutsquare/plugin-insights",
    "@peanutsquare/plugin-ai-visibility",
    "@peanutsquare/plugin-job-desk",
    "@peanutsquare/plugin-security",
    "@peanutsquare/plugin-zernio",
    "@peanutsquare/plugin-google-jobs",
    "@peanutsquare/plugin-tawk",
  ],
  serverExternalPackages: ["@repo/db", "@prisma/client", "prisma", "geoip-lite", "jsdom"],
  outputFileTracingIncludes: {
    "/*": ["../../packages/db/src/generated/prisma-client/**/*", "./content/**/*"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "sas.peanutsquare.com",
      },
      {
        protocol: "https",
        hostname: "www.peanutsquare.com",
      },
      {
        protocol: "https",
        hostname: "peanutsquare.com",
      },
    ],
  },
  async rewrites() {
    // beforeFiles runs before public/. Middleware does not see files in public/.
    return {
      beforeFiles: [
        { source: "/uploads/career-cvs", destination: "/api/career-cvs-unavailable" },
        { source: "/uploads/career-cvs/:path*", destination: "/api/career-cvs-unavailable" },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Uploaded SVG is active XML. Serve it as an image document with no script capability.
        source: "/uploads/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
          },
        ],
      },
    ];
  },
  async redirects() {
    const caseStudiesStatus = getCaseStudiesStatus();
    
    // Map legacy redirects dynamically
    const processedLegacyRedirects = legacyRedirects.map(redirect => {
      if (redirect.caseStudySlug) {
        const isHidden = caseStudiesStatus[redirect.caseStudySlug] !== false; // If not found in content, default to hidden/removed
        const destination = isHidden 
          ? "/case-studies" 
          : `/case-studies/${redirect.caseStudySlug}`;
        
        return {
          source: redirect.source,
          destination,
          permanent: redirect.permanent
        };
      }
      return redirect;
    });

    const seenSources = new Set(processedLegacyRedirects.map(r => r.source));

    // Also automatically register dynamic redirects for all case studies in the content directory 
    // to catch direct /case-study/[new-slug] requests without manual legacy file edits
    const dynamicCaseStudyRedirects = Object.keys(caseStudiesStatus)
      .map(slug => {
        const isHidden = caseStudiesStatus[slug];
        return {
          source: `/case-study/${slug}`,
          destination: isHidden ? "/case-studies" : `/case-studies/${slug}`,
          permanent: true
        };
      })
      .filter(redirect => !seenSources.has(redirect.source));

    const { themeRedirects } = await import(`./modules/themes/${siteTheme}/redirects.js`);

    return [
      // Site-specific redirects come from the active theme (modules/themes/<theme>/redirects.js).
      ...themeRedirects,
      ...processedLegacyRedirects,
      ...dynamicCaseStudyRedirects,
    ];
  },
};

export default withNextIntl(nextConfig);
