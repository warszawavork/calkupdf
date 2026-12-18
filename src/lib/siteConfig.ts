/**
 * Central site URL configuration.
 * Set NEXT_PUBLIC_SITE_URL=https://calcupdf.com in Vercel/Cloudflare env vars
 * when attaching the custom domain — updates sitemap, robots, canonical, and JSON-LD automatically.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://calkupdf.vercel.app";
