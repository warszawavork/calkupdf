import { BLOG_ARTICLES } from "@/data/blogArticles";
import { SITE_URL } from "@/lib/siteConfig";

function escapeRss(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const items = BLOG_ARTICLES.map((article) => {
    const link = `${SITE_URL}/blog/${article.slug}`;
    const pubDate = new Date(`${article.updatedAt}T08:00:00Z`).toUTCString();
    return [
      "    <item>",
      `      <title>${escapeRss(article.titlePl)}</title>`,
      `      <link>${escapeRss(link)}</link>`,
      `      <guid isPermaLink="true">${escapeRss(link)}</guid>`,
      `      <pubDate>${pubDate}</pubDate>`,
      `      <description>${escapeRss(article.excerptPl)}</description>`,
      `      <category>${escapeRss(article.category)}</category>`,
      "    </item>",
    ].join("\n");
  }).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>CalcuPDF — Blog, Poradniki i Aktualizacje</title>
    <link>${escapeRss(SITE_URL)}/blog</link>
    <description>Praktyczne poradniki o fakturach VAT, KSeF FA(3), listach CMR, wycenach budowlanych i podatkach dla firm.</description>
    <language>pl</language>
    <atom:link href="${escapeRss(SITE_URL)}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
