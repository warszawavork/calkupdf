import {
  BLOG_ARTICLES,
  getBlogArticleCover,
  getCategoryMeta,
} from "@/data/blogArticles";

export interface HomeBlogPreviewItem {
  slug: string;
  titlePl: string;
  titleEn: string;
  excerptPl: string;
  excerptEn: string;
  readMinutes: number;
  updatedAt: string;
  categoryLabelPl: string;
  categoryLabelEn: string;
  coverSrc: string;
  coverAltPl: string;
  coverAltEn: string;
}

export interface HomeBlogPreviewPayload {
  totalCount: number;
  featured: HomeBlogPreviewItem[];
}

/**
 * Server-side lightweight projection for the homepage blog showcase.
 * Prevents shipping all 32 full editorial articles (~200 KB) inside the client JS bundle of `/` and `/en`.
 */
export function getHomeBlogPreviewPayload(): HomeBlogPreviewPayload {
  const featured = BLOG_ARTICLES.filter((a) => a.featured)
    .slice(0, 3)
    .map((article) => {
      const meta = getCategoryMeta(article.category);
      const cover = getBlogArticleCover(article.slug, article.category);
      return {
        slug: article.slug,
        titlePl: article.titlePl,
        titleEn: article.titleEn,
        excerptPl: article.excerptPl,
        excerptEn: article.excerptEn,
        readMinutes: article.readMinutes,
        updatedAt: article.updatedAt,
        categoryLabelPl: meta.labelPl,
        categoryLabelEn: meta.labelEn,
        coverSrc: cover.src,
        coverAltPl: cover.altPl,
        coverAltEn: cover.altEn,
      };
    });

  return {
    totalCount: BLOG_ARTICLES.length,
    featured,
  };
}
