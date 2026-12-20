export type StampShape = "rect" | "round";
export type StampInkColor = "navy" | "black" | "crimson" | "emerald";

export interface StampConfig {
  companyName: string;
  nip: string;
  address: string;
  contact: string;
  subtitle?: string;
  shape: StampShape;
  ink: StampInkColor;
}

export const STAMP_INK_HEX: Record<StampInkColor, string> = {
  navy: "#1D4ED8",
  black: "#0F172A",
  crimson: "#B91C1C",
  emerald: "#047857",
};

export const STAMP_STORAGE_KEY = "calcupdf_company_stamp_v1";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateLine(value: string, maxLen: number): string {
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

/**
 * Generates a crisp, transparent-background SVG string for a Polish company stamp
 * (rectangular or circular). Works cleanly in both SSR/Node tests and browser Canvas PNG export.
 */
export function buildCompanyStampSvg(config: StampConfig): string {
  const color = STAMP_INK_HEX[config.ink] ?? STAMP_INK_HEX.navy;
  const company = escapeXml(truncateLine(config.companyName || "TWOJA FIRMA SP. Z O.O.", 38));
  const nipRaw = config.nip.trim();
  const nipLine = nipRaw
    ? escapeXml(truncateLine(nipRaw.toUpperCase().startsWith("NIP") ? nipRaw : `NIP: ${nipRaw}`, 34))
    : "";
  const address = escapeXml(truncateLine(config.address || "", 44));
  const contact = escapeXml(truncateLine(config.contact || "", 44));
  const subtitle = escapeXml(truncateLine(config.subtitle || "", 38));

  if (config.shape === "round") {
    const topArc = company;
    const bottomArc = nipLine || subtitle || "POLSKA";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <defs>
    <path id="topCircle" d="M 34,120 A 86,86 0 1,1 206,120" />
    <path id="bottomCircle" d="M 206,120 A 86,86 0 1,1 34,120" />
  </defs>
  <circle cx="120" cy="120" r="110" fill="none" stroke="${color}" stroke-width="3.5" />
  <circle cx="120" cy="120" r="102" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 3" />
  <circle cx="120" cy="120" r="64" fill="none" stroke="${color}" stroke-width="1.5" />
  <text fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="800" letter-spacing="1.2">
    <textPath href="#topCircle" startOffset="50%" text-anchor="middle">${topArc}</textPath>
  </text>
  <text fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" letter-spacing="1">
    <textPath href="#bottomCircle" startOffset="50%" text-anchor="middle">${bottomArc}</textPath>
  </text>
  <text x="120" y="114" fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="800" text-anchor="middle">${escapeXml(truncateLine(subtitle || "PIECZĘĆ FIRMOWA", 18))}</text>
  <text x="120" y="132" fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" text-anchor="middle">${escapeXml(truncateLine(address || contact, 20))}</text>
</svg>`;
  }

  const lines: Array<{ text: string; size: number; weight: number }> = [
    { text: company, size: 15, weight: 800 },
  ];
  if (subtitle) lines.push({ text: subtitle, size: 10.5, weight: 600 });
  if (address) lines.push({ text: address, size: 11, weight: 600 });
  if (nipLine) lines.push({ text: nipLine, size: 11.5, weight: 700 });
  if (contact) lines.push({ text: contact, size: 10, weight: 600 });

  const startY = 34 + Math.max(0, (5 - lines.length) * 9);
  const textEls = lines
    .map(
      (line, idx) =>
        `<text x="190" y="${startY + idx * 20}" fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="${line.size}" font-weight="${line.weight}" text-anchor="middle">${line.text}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="146" viewBox="0 0 380 146">
  <rect x="6" y="6" width="368" height="134" rx="8" fill="none" stroke="${color}" stroke-width="3" />
  <rect x="12" y="12" width="356" height="122" rx="5" fill="none" stroke="${color}" stroke-width="1" opacity="0.8" />
  ${textEls}
</svg>`;
}

export function stampSvgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Renders the SVG stamp to a crisp transparent PNG data URL in the browser
 * so it embeds cleanly in jsPDF, html-to-image, and A4 previews.
 */
export async function renderStampToPngDataUrl(config: StampConfig): Promise<string> {
  const svg = buildCompanyStampSvg(config);
  const svgUrl = stampSvgToDataUrl(svg);
  if (typeof window === "undefined" || typeof document === "undefined") {
    return svgUrl;
  }
  const width = config.shape === "round" ? 360 : 570;
  const height = config.shape === "round" ? 360 : 219;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(svgUrl);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(svgUrl);
      }
    };
    img.onerror = () => resolve(svgUrl);
    img.src = svgUrl;
  });
}
