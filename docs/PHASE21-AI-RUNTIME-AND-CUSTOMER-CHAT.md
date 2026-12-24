# CALCUPDF STUDIO - PHASE 21: AI RUNTIME & CUSTOMER CHAT

- **Data raportu:** 2026-12-24
- **Status bramki wydania:** **CONDITIONAL GO - RUNTIME READY, PUBLIC RELEASE BLOCKED**
- **Srodowisko weryfikacji:** lokalny kontener Node.js v22.24.0 + Next.js 16.5.3 + Playwright CLI (brak JRE/`java` dla emulatora Firestore, brak live deployu Cloudflare, brak produkcyjnych sekretow AI).

---

## A. Executive Summary
W PHASE 21 zbudowano kompletny, bezpieczny, wielodostawcowy silnik AI Runtime oraz fundament publicznego czatu klienta (`/a/[publicId]`), panel wlasciciela (`Udostepnianie`, `Test czatu`, `Zuzycie`) i panel operacyjny administratora (`AI Runtime & Chat` z kill switchami, limitami, rejestrem zuzycia, audytem i recznym trybem testowym). Wszystkie flagi produkcyjne pozostaja w trybie fail-closed (`AI_RUNTIME_ENABLED=false`, `AI_PUBLIC_CHAT_ENABLED=false`), a publikacja publiczna jest automatycznie zablokowana do czasu przejscia zewnetrznych bramek bezpieczenstwa.

## B. Checkpoint Verification (Phase 19/20)
- Przeniesiono zalacznik promptu poza katalog publiczny do `.checkpoints/phase21-prompt-attachment.txt` (`PUBLIC AISTUDIO = 0`).
- Utworzono czysty checkpoint stanu PHASE 20 w `.checkpoints/phase20-checkpoint-2026-12-24/` (25 MB, 0 plikow `.env*`, `.key`, `.pem`).
- Nie zmodyfikowano istniejacych generatorow dokumentow, kalkulatorow, formatu backupu, Liska AI (`/api/ai`), `firestore.rules`, `wrangler.jsonc` ani DNS.

## C. Architecture Overview
- **Konfiguracja i flagi:** `src/lib/aiRuntimeFlags.ts`
- **Kompilator promptow (12 sekcji / 7 poziomow):** `src/lib/assistantPromptBuilder.ts`
- **Limity atomowe i ksiegowanie:** `src/lib/aiRuntimeQuotas.ts`
- **4 adaptery dostawcow (Web Fetch / Streams):** `src/lib/aiRuntimeAdapters.ts`
- **Router wielokluczowy i fallback:** `src/lib/aiRuntimeRouter.ts`
- **Publikacja, tokeny 256-bit SHA-256 i sesje:** `src/lib/aiRuntimePublishing.ts`
- **Hardened API handlers & routes:** `src/lib/aiRuntimeApiHandlers.ts` oraz 5 tras `src/app/api/*`
- **UI klienta, wlasciciela i admina:** `/a/[publicId]`, `PublicAssistantChatClient.tsx`, `AssistantOwnerRuntimePanel.tsx`, `AdminAiRuntimeTab.tsx`.

## D. Feature Flags & Fail-Closed Defaults
| Flaga | Domyslna wartosc | Opis |
|---|---|---|
| `AI_RUNTIME_ENABLED` | `false` | Glowny wlacznik inferencji asystentow |
| `AI_PUBLIC_CHAT_ENABLED` | `false` | Glowny wlacznik publicznych linkow `/a/[publicId]` |
| `AI_STREAMING_ENABLED` | `true` | Streaming SSE tam gdzie dostawca go wspiera |
| `AI_CONVERSATION_PERSISTENCE_ENABLED` | `false` | Zapis historii rozmow po stronie serwera |
| `AI_USAGE_LIMITS_ENABLED` | `true` | Twarde egzekwowanie 7 warstw limitow |

Flagi sa czytane wylacznie ze zmiennych srodowiskowych serwera (brak obejsc przez `localStorage`, naglowki, cookies lub query params).

## E. Public Release Gate (`evaluatePublicReleaseGates`)
Publikacja i otwarcie `/a/[publicId]` sa zablokowane dopoki KTORYKOLWIEK z warunkow nie jest spelniony:
1. `globalKillSwitchActive === false`
2. `AI_RUNTIME_ENABLED === true`
3. `AI_PUBLIC_CHAT_ENABLED === true`
4. `AI_USAGE_LIMITS_ENABLED === true`
5. `hasConfiguredProvider === true`
6. `firestoreEmulatorPassed === true` (obecnie **BLOCKED** - brak `java`)
7. `workerdTestsPassed === true` (obecnie **BLOCKED** - brak uruchomienia Workerd/Miniflare CI)
8. `wafRateLimitConfigured === true` (obecnie **PENDING OWNER**)
9. `privacyDisclosureApproved === true` (obecnie **PENDING OWNER**)

## F. Provider Adapters (4 Real Contracts)
| Dostawca | Transport | Streaming SSE | Auth | Walidacja modelu / URL |
|---|---|---|---|---|
| `gemini` | REST HTTPS `v1beta` | Tak (`alt=sse`) | `x-goog-api-key` | `validateTrustedHttpsUrl` + `validateModelName` |
| `groq` | OpenAI-compatible HTTPS | Tak (`stream_options`) | `Authorization: Bearer` | `validateTrustedHttpsUrl` + `validateModelName` |
| `cloudflare_workers_ai` | Native `env.AI.run()` | Honest non-stream | Worker binding `AI` | `^@cf/[a-z0-9._-]+/[a-z0-9._-]+$` |
| `openrouter` | OpenAI-compatible HTTPS | Tak (`stream_options`) | `Authorization: Bearer` | `validateTrustedHttpsUrl` + `validateModelName` |

*Poprawka wykryta przez testy jednostkowe:* naprawiono walidacje nazw modeli `@cf/...` w adapterze Workers AI bez oslabiania `validateModelName` dla providerow HTTP.

## G. Minimal `wrangler.jsonc` Diff Proposal (NOT Applied)
Plik `wrangler.jsonc` NIE zostal zmodyfikowany. Minimalny diff wymagany dopiero gdy wlasciciel zdecyduje sie wlaczyc Cloudflare Workers AI:
```jsonc
  "ai": {
    "binding": "AI"
  }
```
Nalezy dodac powyzsze pole obok `durable_objects` / `services`, zachowujac `TelegramIdempotencyDO` bez zmian.

## H. Multi-Key Routing & Fallback Discipline
- Wykorzystuje istniejace funkcje PHASE 19: `selectProviderKeyRoute`, `evaluateFallbackTransition`, `resolveAllowlistedSecretHandle`.
- Na HTTP `429` router **nie przechodzi** na inny klucz w tej samej `quotaGroupId`.
- Na HTTP `401`, `403`, `invalid_key`, `policy_violation` router **nie wykonuje retry ani fallbacku**.
- Domyslnie `allowCrossProviderFallback` jest `false`; przy jawnym wlaczeniu `resolveModelForCandidateProvider` dobiera aktywny model nalezacy do dostawcy zapasowego.

## I. System Prompt Builder & Anti-Injection Boundaries
- 12 sekcji kompilowanych z profilu PHASE 20 (`AssistantProfileConfig`).
- Scisla 7-poziomowa hierarchia instrukcji (bezpieczenstwo platformy > reguly systemowe > ograniczenia wlasciciela > rola > dane biznesowe `<business_data>` > kontekst rozmowy > wiadomosc uzytkownika).
- `sanitizePromptDataBlock` neutralizuje tagi `</system>`, `</business_data>`, `</instructions>`, znaki kontrolne oraz potrojny backtick.

## J. Atomic Quotas & 7-Layer Budget Control
Warstwy sprawdzane przed kazdym wywolaniem upstream:
1. Global kill switch
2. Per-provider kill switch
3. Zawieszenie konkretnego asystenta (`suspendedAssistantIds`)
4. Globalne limity dzienne i miesieczne
5. Limity dzienne providera / `quotaGroupId` / klucza
6. Limity dzienne i miesieczne asystenta
7. Limit dzienny odwiedzajacego oraz okno przesuwne RPM (60s)

Cykl zycia: `reserve -> settle | release` z wygasaniem TTL (minimum 5 s), co eliminuje wyciek rezerwacji po przerwanym lub zawieszonym zadaniu.

## K. Honest Usage & Cost Accounting
- Kazdy wpis w `ledger` jawnie oznacza `usageSource`: `provider_reported | estimated | missing`.
- `estimateCostUsdHonest` zwraca wersjonowany szacunek (`pricingVersion`) tylko dla modeli z tabela cenowa oraz `null` dla modeli niezweryfikowanych (brak zmyslonych kwot).

## L. Public Assistant Links & Token Security
- Tokeny generowane przez CSPRNG (`crypto.getRandomValues`, 32 bajty = 256 bitow, base64url).
- W stanie serwera przechowywany jest wylacznie skrot **SHA-256** (`publicTokenHash`) oraz 6-znakowy prefiks podgladu (`tokenPrefix`).
- Pelny link `/a/<token>` jest zwracany wylacznie jednorazowo przy publikacji lub rotacji.
- Obslugiwane akcje: `publish`, `rotate_link`, `unpublish`, `revoke`, `update_retention`.

## M. Public DTO Sanitization
`PublicAssistantDto` zwracany przez `GET /api/a/[publicId]` zawiera wylacznie bezpieczne pola publiczne (`displayName`, `roleLabel`, `shortDescription`, `avatarTone`, `greeting`, `sampleQuestions`, `language`, `aiDisclosure`, `limitationsNote`, `retentionMode`, `streamingSupported`). Zero `ownerUid`, zero `assistantId`, zero nazw sekretow i e-maili.

## N. Visitor Sessions, Conversations & Retention
- Ciasteczko sesji `calcupdf_ai_sess`: losowe `sess_...`, `HttpOnly; SameSite=Lax; Secure; Max-Age=86400`.
- Brak browser fingerprintingu oraz brak surowego IP w rejestrze zuzycia.
- 3 tryby retencji: `none` (brak zapisu), `ephemeral` (2h), `limited_24h` (24h).
- Pelna izolacja rozmow po parze `(assistantId, sessionHash)`.

## O. API Endpoints Matrix
| Metoda i trasa | Rola | Naglowki / ochrona |
|---|---|---|
| `GET /api/a/[publicId]` | Publiczna | `X-Robots-Tag: noindex, nofollow`, rate limit IP, `404` / `503` |
| `GET / POST /api/ai-assistants/publish` | Wlasciciel | RS256 Bearer, CSRF Origin, release gate |
| `POST /api/ai-assistants/chat` | Wlasciciel / Klient | Stream-bounded JSON (24 KB), blokada `FORBIDDEN_OVERRIDE`, SSE |
| `GET / POST /api/admin/ai-runtime` | Admin | `requireAdminAuth`, obowiazkowy powod zmiany, Audit Log |
| `POST /api/admin/ai-runtime/test` | Admin | Tylko reczne klikniecie, uczciwe `NOT CONFIGURED` bez sekretu |

Nieobslugiwane metody HTTP na wszystkich 5 trasach zwracaja `405` z naglowkiem `Allow` i `X-Robots-Tag: noindex, nofollow`.

## P. Public Customer Chat UI (`/a/[publicId]`)
- Estetyka Warm Editorial (`#F6F3EE`, `#20252B`, `#E98636`, `#A94D0E`, `#DCE8E6`, `#1F4E4A`).
- Renderowanie odpowiedzi wylacznie jako bezpieczny plain text (zero `dangerouslySetInnerHTML`).
- Streaming SSE z przyciskiem **Stop**, obsluga fallbacku JSON, klikalne pytania FAQ, obsluga bledow z przyciskiem **Ponow**.
- Staly baner transparentnosci AI oraz link do `/polityka-prywatnosci`.
- `robots: { index: false, follow: false }`, wykluczenie z `sitemap.xml`.

## Q. Owner Studio Runtime Panel
- Nowy komponent `AssistantOwnerRuntimePanel.tsx` osadzony pod `AssistantProfileView` w `/asystenci-ai`.
- 3 zakladki: `Udostepnianie` (lista blokerow, checkbox warunkow, retencja, publikacja/rotacja/cofniecie), `Test czatu` (uczciwy stan wylaczonego silnika), `Zuzycie` (rzeczywiste dane z serwera bez danych mock).

## R. Admin Runtime Control & Manual Test Mode
- Nowa zakladka `AI Runtime & Chat` w `/admin` (`AdminAiRuntimeTab.tsx`).
- Podglad bramek wydania i flag srodowiska (read-only).
- Global kill switch + per-provider kill switches + zawieszanie asystenta + limity dzienne/RPM z wymaganym powodem i Audit Log.
- Reczny test API (`Uruchom test API`) z jawnym ostrzezeniem o zuzyciu tokenow; brak automatycznych wywolan przy ladowaniu strony.

## S. Mock vs Real Provider Verification Status
| Zakres | Status | Uwagi |
|---|---|---|
| Testy mock wszystkich 4 adapterow (Gemini, Groq, Workers AI, OpenRouter) | **PASS** | `src/lib/phase21AiRuntime.test.ts` (bez kosztow API) |
| Testy live API z prawdziwymi kluczami | **NOT RUN (NO SECRETS)** | Brak sekretow w srodowisku lokalnym; brak automatycznych platnych wywolan |
| Test recznego klikniecia admina bez sekretu | **PASS (`NOT CONFIGURED`)** | Nie wysyla falszywej odpowiedzi AI |

## T. Automated Test & Build Results
- `./node_modules/.bin/tsc --noEmit`: **PASS** (0 bledow)
- `npm test`: **339/339 PASS** (0 fail, w tym nowy zestaw `phase21AiRuntime.test.ts` oraz zaktualizowana lista `noindex` w `phase16SecuritySeo.test.ts`)
- `./node_modules/.bin/eslint src`: **PASS** (0 bledow, 0 ostrzezen)
- `NODE_ENV=production ./node_modules/.bin/next build`: **PASS (96/96 tras)**

## U. HTTP Audit & Secret Hygiene
- `GET /a/test-invalid-...` -> HTTP 200 (bezpieczny shell bez prywatnych danych SSR)
- `GET /api/a/test-invalid-...` -> HTTP 404 + `X-Robots-Tag: noindex, nofollow`
- `GET /api/ai-assistants/publish` -> HTTP 401 + `X-Robots-Tag: noindex, nofollow`
- `GET /api/admin/ai-runtime` -> HTTP 401 + `X-Robots-Tag: noindex, nofollow`
- `GET /api/admin/ai-runtime/test` -> HTTP 405 + `X-Robots-Tag: noindex, nofollow`
- `GET /api/ai-assistants/chat` -> HTTP 405 + `X-Robots-Tag: noindex, nofollow`
- `POST /api/ai-assistants/chat` (public, fail-closed) -> HTTP 503 `PUBLIC_CHAT_DISABLED`
- `POST /api/admin/ai-runtime/test` (unauth) -> HTTP 401
- `/sitemap.xml`: 0 wystapien `/a/`, `/asystenci-ai`, `/admin`.
- Skan `.next/static`: **0 wyciekow sekretow**.
- `public/`: **0 plikow roboczych AI Studio**.
- Wszystkie nowe pliki PHASE 21: **0 dlugich kresek U+2013/U+2014**, **0 `@gmail.com`**.

## V. Multi-Viewport Playwright QA (1440/1024/768/390/360)
- `/a/test-invalid-token-000000000000000000000`: **5/5 PASS** (`overflow: 0`, `longDashes: 0`, `textLen: 738`)
- `/asystenci-ai`: **5/5 PASS** (`overflow: 0`, `longDashes: 0`, `textLen: 1886-1943`)
- `/admin` @ `1440x900`: **PASS** (`overflow: 0`, `longDashes: 0`, `textLen: 1546`)
- Pozostale viewporty `/admin` (`1024/768/390/360`) oraz `/`: **NOT COMPLETED** (limit czasu kontenera podczas kolejnych przeladowan Chromium; brak zmian layoutu na `/`).

## W. Privacy & Legal Readiness
- Przygotowano propozycje prawna do recznego przegladu wlasciciela: `docs/PRIVACY-POLICY-AI-PROPOSAL.md`.
- Oficjalne strony `/polityka-prywatnosci` i `/en/privacy` nie zostaly automatycznie zmienione.

## X. Blocked External Release Gates (Honest Status)
| Bramka | Status | Powod |
|---|---|---|
| Testy Firestore Rules Emulator | **BLOCKED** | Brak `java` / JRE w kontenerze lokalnym |
| Testy Cloudflare Workerd / Miniflare | **BLOCKED** | Wymaga uruchomienia poza tym krokiem (`wrangler` obecny lokalnie jako bin) |
| Trwaly store limitow/publikacji multi-isolate | **REQUIRED BEFORE PUBLIC** | Obecny `InMemoryQuotaStore` / `AiRuntimeStateStore` jest procesowo-lokalny; przed otwarciem ruchu produkcyjnego wymagany Durable Objects SQLite lub zweryfikowane transakcje Firestore |
| Cloudflare WAF Rate Limiting dla `/api/a/*` | **PENDING OWNER** | Wymaga konfiguracji w panelu Cloudflare |
| Sekrety dostawcow AI i test live | **PENDING OWNER** | Wymaga ustawienia `wrangler secret put` |
| Zatwierdzenie polityki prywatnosci AI | **PENDING OWNER** | Wymaga przegladu `docs/PRIVACY-POLICY-AI-PROPOSAL.md` |

## Y. Owner Action Checklist Before Enabling Public Chat
1. Uruchomic lokalnie emulator Firestore (z Java) i potwierdzic 18/18 scenariuszy PASS.
2. Dodac binding `"ai": { "binding": "AI" }` w `wrangler.jsonc` (jesli Workers AI ma byc aktywne) i podpiac Durable Object SQLite pod atomowy store limitow/publikacji.
3. Skonfigurowac sekrety dostawcow AI (`GEMINI_API_KEY_PRIMARY`, opcjonalnie `GROQ_API_KEY_PRIMARY`, `OPENROUTER_API_KEY`).
4. Skonfigurowac regule Cloudflare WAF Rate Limiting dla `/api/ai-assistants/chat` i `/api/a/*`.
5. Zatwierdzic i opublikowac aktualizacje polityki prywatnosci (`docs/PRIVACY-POLICY-AI-PROPOSAL.md`).
6. Przetestowac recznie 1 wywolanie w zakladce `/admin` -> `AI Runtime & Chat` -> `Uruchom test API`.
7. Dopiero po zaliczeniu wszystkich powyzszych krokow ustawic `AI_RUNTIME_ENABLED=true` i (po becie) `AI_PUBLIC_CHAT_ENABLED=true`.

## Z. Known Limitations
- W obecnym srodowisku `AiRuntimeStateStore` i `InMemoryQuotaStore` przechowuja stan w pamieci procesu (deterministycznie dla testow i fail-closed preview). Dla produkcji Cloudflare Workers w wielu izolatach niezbedny jest trwaly backend atomowy (DO SQLite / Firestore transactions).
- Brak zdjecia podgladu na zywo zalogowanej sesji wlasciciela/admina w srodowisku bez tokena Firebase ID.

## AA. Final Verdict
**`CONDITIONAL GO - RUNTIME READY, PUBLIC RELEASE BLOCKED`**

Silnik AI Runtime, 4 adaptery dostawcow, router wielokluczowy, kompilator promptow, atomowe limity, tokenizacja linkow `/a/[publicId]` oraz panele wlasciciela i admina sa zaimplementowane, przetestowane (339/339 testow, `tsc`, `eslint`, `next build` 96/96) i bezpiecznie zabezpieczone w trybie fail-closed. Otwarcie publicznego czatu AI pozostaje celowo zablokowane do czasu zamkniecia zewnetrznych bramek w sekcjach X i Y.
