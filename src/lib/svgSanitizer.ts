/**
 * Defensive sanitizer for user-uploaded SVG company logos.
 * Strips executable content, event handlers, foreignObject, and external URLs
 * before storing or rendering an SVG as a data URL.
 */

const DANGEROUS_ELEMENTS_RE =
  /<\s*(script|foreignObject|iframe|object|embed|applet|link|meta|base|audio|video|animate|animateTransform|set)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGEROUS_SELF_CLOSING_RE =
  /<\s*(script|foreignObject|iframe|object|embed|applet|link|meta|base|audio|video|animate|animateTransform|set)[^>]*\/?\s*>/gi;

const EVENT_ATTR_RE = /\s+on[a-zA-Z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const JS_OR_DATA_HTML_ATTR_RE =
  /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|webp);)|https?:|\/\/)[^"]*"|'\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|webp);)|https?:|\/\/)[^']*')/gi;
const CSS_EXPRESSION_RE = /(?:expression\s*\(|javascript:|url\s*\(\s*["']?(?:https?:|\/\/|javascript:|data:(?!image\/)))/gi;

export interface SvgSanitizeResult {
  ok: boolean;
  sanitizedSvg?: string;
  dataUrl?: string;
  reason?: string;
}

/**
 * Validates and sanitizes raw SVG markup for safe logo usage.
 */
export function sanitizeSvgMarkup(rawSvg: string, maxBytes = 256 * 1024): SvgSanitizeResult {
  const input = String(rawSvg || "").trim();
  if (!input) {
    return { ok: false, reason: "Plik SVG jest pusty." };
  }
  if (new TextEncoder().encode(input).byteLength > maxBytes) {
    return { ok: false, reason: "Plik SVG przekracza maksymalny bezpieczny rozmiar (256 KB)." };
  }
  if (!/<\s*svg[\s>]/i.test(input)) {
    return { ok: false, reason: "Nieprawidłowy format pliku SVG." };
  }

  let cleaned = input
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<!ENTITY[^>]*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(DANGEROUS_ELEMENTS_RE, "")
    .replace(DANGEROUS_SELF_CLOSING_RE, "")
    .replace(EVENT_ATTR_RE, "")
    .replace(JS_OR_DATA_HTML_ATTR_RE, "")
    .replace(/style\s*=\s*"([^"]*)"/gi, (_m, css: string) =>
      `style="${css.replace(CSS_EXPRESSION_RE, "")}"`
    )
    .replace(/style\s*=\s*'([^']*)'/gi, (_m, css: string) =>
      `style='${css.replace(CSS_EXPRESSION_RE, "")}'`
    );

  // Strip any residual <script or javascript: references defensively
  if (/<\s*(?:script|foreignObject)\b|javascript\s*:/i.test(cleaned)) {
    return { ok: false, reason: "Plik SVG zawiera niedozwolony kod aktywny." };
  }

  // Strip bare external image tags using http/https or data:text/html
  cleaned = cleaned.replace(
    /<\s*image\b[^>]*\b(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|data:text)[^"']*["'][^>]*\/?\s*>/gi,
    ""
  );

  const encoded = encodeURIComponent(cleaned);
  return {
    ok: true,
    sanitizedSvg: cleaned,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encoded}`,
  };
}

/**
 * Decodes a `data:image/svg+xml...` URL and returns a sanitized `data:image/svg+xml;charset=utf-8,...` URL.
 */
export function sanitizeSvgDataUrl(rawDataUrl: string): SvgSanitizeResult {
  const input = String(rawDataUrl || "").trim();
  const match = input.match(/^data:image\/svg\+xml(;[^,]*)?,(.*)$/i);
  if (!match) {
    return { ok: false, reason: "Nieprawidłowy nagłówek data URL SVG." };
  }
  const meta = (match[1] || "").toLowerCase();
  const payload = match[2] || "";
  let rawSvg = "";
  try {
    if (meta.includes(";base64")) {
      rawSvg = atob(payload);
    } else {
      rawSvg = decodeURIComponent(payload);
    }
  } catch {
    return { ok: false, reason: "Nie udało się zdekodować pliku SVG." };
  }
  return sanitizeSvgMarkup(rawSvg);
}
