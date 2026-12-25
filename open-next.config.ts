import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Serve all prerendered Next.js App Router pages and Next.js 16 RSC segment
 * prefetches directly from Cloudflare Workers Static Assets (`cdn-cgi/_next_cache`)
 * via OpenNext Cache Interception. Dynamic `/api/**` routes are not in the
 * prerender manifest and continue running through the Worker route handlers.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
