import type { Metadata } from "next";
import { SITE_URL } from "@/lib/siteConfig";
import { getHomeBlogPreviewPayload } from "@/lib/homeBlogPreview";
import { EnHomeClient } from "./EnHomeClient";

export const metadata: Metadata = {
  title:
    "CalcuPDF - Online Invoice Generator PDF, Quote Maker, CMR & 3D Calculators",
  description:
    "Create clean A4 commercial quotes, VAT & proforma invoices, CMR consignment notes, car sale contracts, handover protocols, and 3D tile, paint, flooring, margin & hourly rate calculations straight to PDF & JPG with custom logo, stamp, and signature.",
  keywords: [
    "invoice generator pdf",
    "online quote maker",
    "proforma invoice generator",
    "cmr consignment note pdf",
    "3d tile calculator",
    "paint and flooring calculator",
    "margin markup vat calculator",
    "b2b freelance hourly rate calculator",
    "calcupdf",
  ],
  alternates: {
    canonical: "/en",
    languages: {
      pl: "/",
      en: "/en",
      "x-default": "/en",
    },
  },
  openGraph: {
    locale: "en_US",
    type: "website",
    siteName: "CalcuPDF",
    title: "CalcuPDF - Invoice Generator PDF, Quote Maker & 3D Calculators",
    description:
      "Fast A4 PDF & JPG business suite: custom-branded quotes with logo, stamp & signature, 9 invoice types, CMR notes, contracts, and 9 construction & finance calculators.",
  },
};

const EN_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "CalcuPDF",
      url: `${SITE_URL}/en`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      description:
        "Online A4 PDF & JPG document generator for quotes, VAT & proforma invoices, CMR consignment notes, contracts, and construction/business calculators.",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How do I create a branded PDF quote or invoice online?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Open the Quote or Invoice Generator on CalcuPDF, enter your company and client details, upload your logo, optionally add a stamp or handwritten signature, and click Download PDF A4 or JPG.",
          },
        },
        {
          "@type": "Question",
          name: "Does CalcuPDF support VAT-exempt quotes and custom tax rates?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. You can enter any custom VAT/tax rate per line item or switch on VAT-Exempt mode to display clean total prices with a legal exemption note.",
          },
        },
        {
          "@type": "Question",
          name: "Can I transfer 3D tile or material calculations directly into a quote?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. Calculate exact tiles, adhesive, paint, or flooring with waste allowance and transfer the itemized list directly into the A4 Quote Generator in one click.",
          },
        },
      ],
    },
  ],
};

export default function EnHomePage() {
  const blogPreview = getHomeBlogPreviewPayload();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(EN_JSON_LD) }}
      />
      <EnHomeClient blogPreview={blogPreview} />
    </>
  );
}
