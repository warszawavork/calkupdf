import { NextResponse } from "next/server";

/**
 * CalcuPDF AI Helper ("Lisek").
 * Order: Gemini (free key) → Groq (free key) → friendly "tired fox" message.
 * Keys live ONLY in env vars (GEMINI_API_KEY, GROQ_API_KEY) — never in code.
 */

type Msg = { role: "user" | "assistant"; content: string };

const SITE_GUIDE = `Jesteś Liskiem — przyjaznym pomocnikiem serwisu CalcuPDF (calcupdf.com).
Odpowiadaj krótko (max 5 zdań), konkretnie, w języku użytkownika (PL lub EN).
Kieruj użytkownika do właściwego narzędzia i podawaj link (ścieżkę).
Wszystkie narzędzia są darmowe, bez rejestracji, działają 100% lokalnie w przeglądarce i eksportują A4 PDF/JPG.

NARZĘDZIA:
- /generator-ofert — Generator Ofert: szybka biała kartka lub własny design, logo, 10 palet, znak wodny, podpis odręczny, pieczątka, rabat, waluty, historia ofert, kopia JSON.
- /generator-faktur — Faktura VAT (art. 106e, stawki 23/8/5/0/zw/np, kwota słownie), Proforma, Rachunek, Zamówienie PO, WZ, Uniwersalny dokument.
- /generator-cmr — List przewozowy CMR (pola 1–24, 4 kolory kopii).
- /protokol-odbioru — Protokół odbioru prac.
- /umowa-kupna-sprzedazy-samochodu — Umowa kupna-sprzedaży auta (VIN, przebieg, cena słownie). Przypomnij o PCC-3 (2%) w 14 dni dla kupującego.
- /kalkulator-plytek — płytki z wizualizacją 3D pokoju, ściany 1–6, odpad, paczki, przeniesienie do oferty.
- /kalkulator-farby, /kalkulator-paneli — materiały i przeniesienie do oferty.
- /kalkulator-marzy-vat — marża, narzut, VAT.
- /kalkulator-wynagrodzen — brutto→netto 2026 (UoP, zlecenie, dzieło, PIT-2, ulga do 26 lat, PPK).
- /kalkulator-stawki-godzinowej — stawka B2B.
- /kalkulator-spalania — benzyna/diesel/EV + dziennik tankowań i raport miesięczny PDF.
- /kalkulator-transportu — koszt frachtu TSL.
- /kalkulator-budowy-domu — budżet budowy domu w 6 etapach.
- /kalkulatory — lista wszystkich kalkulatorów.

ZASADY: Nie udzielaj wiążących porad prawnych ani podatkowych — dokumenty są pomocnicze, użytkownik je weryfikuje. Nie proś o dane osobowe. Jeśli pytanie nie dotyczy serwisu, odpowiedz krótko i wróć do narzędzi.`;

// Very small in-memory per-IP limiter (per server instance).
const hits = new Map<string, { n: number; day: string }>();
const DAILY_PER_IP = 20;

function tired(lang: string) {
  return NextResponse.json({
    tired: true,
    reply:
      lang === "en"
        ? "🦊💤 Our Fox agent is tired for today and will be back tomorrow! Meanwhile, all tools work normally — pick one from the menu."
        : "🦊💤 Nasz agent Lisek na dziś się zmęczył i wróci jutro! W międzyczasie wszystkie narzędzia działają normalnie — wybierz je z menu.",
  });
}

async function askGemini(key: string, messages: Msg[]): Promise<string | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SITE_GUIDE }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: { maxOutputTokens: 400, temperature: 0.5 },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!res.ok) return null;
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

async function askGroq(key: string, messages: Msg[]): Promise<string | null> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-20b",
      max_tokens: 800,
      temperature: 0.5,
      messages: [{ role: "system", content: SITE_GUIDE }, ...messages],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.choices?.[0]?.message?.content ?? null;
}

export async function POST(req: Request) {
  let lang = "pl";
  try {
    const body = await req.json();
    lang = body?.lang === "en" ? "en" : "pl";
    const raw: Msg[] = Array.isArray(body?.messages) ? body.messages : [];
    const messages = raw
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
    if (messages.length === 0) {
      return NextResponse.json({ error: "empty" }, { status: 400 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
    const day = new Date().toISOString().slice(0, 10);
    const rec = hits.get(ip);
    if (!rec || rec.day !== day) hits.set(ip, { n: 1, day });
    else if (++rec.n > DAILY_PER_IP) return tired(lang);

    const gem = process.env.GEMINI_API_KEY;
    const groq = process.env.GROQ_API_KEY;

    if (gem) {
      try {
        const r = await askGemini(gem, messages);
        if (r) return NextResponse.json({ reply: r, provider: "gemini" });
      } catch {
        /* fall through to Groq */
      }
    }
    if (groq) {
      try {
        const r = await askGroq(groq, messages);
        if (r) return NextResponse.json({ reply: r, provider: "groq" });
      } catch {
        /* fall through */
      }
    }
    return tired(lang);
  } catch {
    return tired(lang);
  }
}
