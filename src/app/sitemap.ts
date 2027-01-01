import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteConfig";
import { POLISH_DOC_TEMPLATES } from "@/data/polishDocuments";
import { BLOG_ARTICLES } from "@/data/blogArticles";
import { EN_SEO_TOOL_PAGES } from "@/data/enSeoToolPages";

const LAST_MODIFIED = new Date("2027-01-01T00:00:00Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL;
  const now = LAST_MODIFIED;

  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      alternates: {
        languages: {
          pl: baseUrl,
          en: `${baseUrl}/en`,
          "x-default": `${baseUrl}/en`,
        },
      },
    },
    {
      url: `${baseUrl}/en`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      alternates: {
        languages: {
          pl: baseUrl,
          en: `${baseUrl}/en`,
          "x-default": `${baseUrl}/en`,
        },
      },
    },
    {
      url: `${baseUrl}/generator-ofert`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/generator-faktur`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/kalkulatory`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/dokumenty`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/wypelniacz-umow`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/kalkulator-plytek`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/kalkulator-farby`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/kalkulator-paneli`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/kalkulator-marzy-vat`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/kalkulator-transportu`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/kalkulator-spalania`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/kalkulator-budowy-domu`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/kalkulator-stawki-godzinowej`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/kalkulator-wynagrodzen`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/generator-cmr`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/protokol-odbioru`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/umowa-kupna-sprzedazy-samochodu`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    ...POLISH_DOC_TEMPLATES.map((doc) => ({
      url: `${baseUrl}/dokumenty/${doc.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    {
      url: `${baseUrl}/blog`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...BLOG_ARTICLES.map((article) => ({
      url: `${baseUrl}/blog/${article.slug}`,
      lastModified: new Date(`${article.updatedAt}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
    ...EN_SEO_TOOL_PAGES.map((tool) => ({
      url: `${baseUrl}/en/${tool.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
      alternates: {
        languages: {
          en: `${baseUrl}/en/${tool.slug}`,
          pl: `${baseUrl}${tool.plPath}`,
          "x-default": `${baseUrl}/en/${tool.slug}`,
        },
      },
    })),
    {
      url: `${baseUrl}/polityka-prywatnosci`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
      alternates: {
        languages: {
          pl: `${baseUrl}/polityka-prywatnosci`,
          en: `${baseUrl}/en/privacy`,
          "x-default": `${baseUrl}/en/privacy`,
        },
      },
    },
    {
      url: `${baseUrl}/en/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
      alternates: {
        languages: {
          pl: `${baseUrl}/polityka-prywatnosci`,
          en: `${baseUrl}/en/privacy`,
          "x-default": `${baseUrl}/en/privacy`,
        },
      },
    },
    {
      url: `${baseUrl}/regulamin`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
      alternates: {
        languages: {
          pl: `${baseUrl}/regulamin`,
          en: `${baseUrl}/en/terms`,
          "x-default": `${baseUrl}/en/terms`,
        },
      },
    },
    {
      url: `${baseUrl}/en/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
      alternates: {
        languages: {
          pl: `${baseUrl}/regulamin`,
          en: `${baseUrl}/en/terms`,
          "x-default": `${baseUrl}/en/terms`,
        },
      },
    },
    {
      url: `${baseUrl}/kontakt`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
      alternates: {
        languages: {
          pl: `${baseUrl}/kontakt`,
          en: `${baseUrl}/en/contact`,
          "x-default": `${baseUrl}/en/contact`,
        },
      },
    },
    {
      url: `${baseUrl}/en/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
      alternates: {
        languages: {
          pl: `${baseUrl}/kontakt`,
          en: `${baseUrl}/en/contact`,
          "x-default": `${baseUrl}/en/contact`,
        },
      },
    },
  ];
}
