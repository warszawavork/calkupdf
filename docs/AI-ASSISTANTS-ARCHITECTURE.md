# CalcuPDF Studio - Asystenci AI: Architektura Platformy, Operacje Admina i Model Firestore

- **Wersja dokumentu:** PHASE 18 (Fundament Produktu i Architektura)
- **Data:** 2026-12-24
- **Status wdrożenia:** ARCHITEKTURA + KONTRAKTY TYPESCRIPT + ZAMKNIĘTY PREVIEW ADMINA (brak podłączenia produkcyjnych kluczy AI, brak publikacji nowych reguł Firestore)
- **Powiązane moduły kodu:**
  - `src/lib/aiAssistantsContracts.ts`
  - `src/lib/aiAssistantsAccessHandler.ts`
  - `src/app/api/ai-assistants/access/route.ts`
  - `src/app/asystenci-ai/page.tsx`
  - `src/components/AiAssistantsPageClient.tsx`
  - `src/components/AiAssistantWizardPreview.tsx`

---

## 1. Cel produktu i granice bezpieczeństwa (PHASE 18)

Moduł **Asystenci AI** to przyszły filar produktowy CalcuPDF Studio pozwalający właścicielom firm i specjalistom tworzyć własnych asystentów (np. *Manager sprzedaży samochodów premium*, *Asystent biura rachunkowego B2B*) bez znajomości prompt engineeringu, za pomocą przejrzystego 5-etapowego kreatora.

### Zasady nienaruszalne
1. **Zero kluczy API w przeglądarce:** żaden sekret dostawcy AI nie może mieć prefiksu `NEXT_PUBLIC_` ani trafiać do bundle klienta.
2. **Dostęp fail-closed:** każdy endpoint i widok administracyjny wymaga weryfikacji po stronie serwera za pomocą `requireAdminAuth` (`src/lib/adminAuth.ts` - RS256 Firebase ID Token + `ADMIN_UIDS` jako identyfikator główny, `ADMIN_EMAILS` jako pomocniczy). Brak jakiegokolwiek zahardkodowanego prywatnego adresu e-mail właściciela w nowej logice.
3. **Brak fałszywych danych:** przed podłączeniem produkcyjnego ruchu panel prezentuje uczciwy stan `0` (empty state) oraz wyraźną etykietę `PREVIEW`.
4. **Ochrona SEO:** `/asystenci-ai` oraz `/api/ai-assistants/*` są wykluczone z `sitemap.xml` i oznaczone `noindex, nofollow` (zarówno w metadanych Next.js, jak i w nagłówku HTTP `X-Robots-Tag`).

---

## 2. Architektura wielodostawcowa (Multi-Provider Abstraction)

Platforma nie przywiązuje CalcuPDF Studio do jednego dostawcy LLM. Wszystkie wywołania przechodzą przez wspólny kontrakt `AiProviderAdapter` (`src/lib/aiAssistantsContracts.ts`).

### 2.1. Porównanie dostawców AI

| Dostawca | Rola w architekturze | Zmienna sekretu (serwer) | Streaming | System Instruction | JSON Mode | Mocne strony / uwagi operacyjne |
|---|---|---|---|---|---|---|
| **Google Gemini API** | Główny (`primary`) | `GEMINI_API_KEY` | Tak | Tak | Tak | Bardzo wysoka jakość języka polskiego, stabilne instrukcje systemowe, rozbudowany darmowy i płatny tier w Google AI Studio / Vertex. |
| **Groq Cloud** | Szybki fallback (`fast_fallback`) | `GROQ_API_KEY` | Tak | Tak | Tak | Bardzo niskie opóźnienie (fast inference) dla modeli otwartych (np. Llama), idealny jako zapasowy tor przy przeciążeniu głównego dostawcy. |
| **Cloudflare Workers AI** | Edge fallback (`edge_fallback`) | `CLOUDFLARE_AI_API_TOKEN` lub binding `AI` | Tak | Tak | Częściowy | Natywne działanie w infrastrukturze Cloudflare Workers, brak dodatkowego hopa sieciowego, rozliczanie w Neurons. |
| **OpenRouter** | Router wielomodelowy (`router`) | `OPENROUTER_API_KEY` | Tak | Tak | Tak | Jedno API do wielu rodzin modeli, szybkie przełączanie modelu bez refaktoru adaptera. |

### 2.2. Wspólny interfejs adaptera (`AiProviderAdapter`)

```ts
export interface AiProviderAdapter {
  readonly id: AiProviderId;
  isConfigured(): boolean;
  generate(req: AiGenerationRequest, signal?: AbortSignal): Promise<AiGenerationResponse>;
  stream(req: AiGenerationRequest, signal?: AbortSignal): AsyncIterable<AiStreamChunk>;
}
```

### 2.3. Polityka odporności: streaming, timeout, retry, fallback, max output

1. **Streaming:** domyślny tryb dla czatu (SSE / `ReadableStream` z chunkami `delta` -> `done` / `error`), skracający czas do pierwszego tokenu (TTFT).
2. **Timeout:** obowiązkowy `AbortController` na każdym wywołaniu upstream (domyślnie 18-25 s zależnie od dostawcy) - brak wiszących requestów w Cloudflare Workerze.
3. **Retry:** maksymalnie 1 kontrolowana powtórka z jitterem wyłącznie dla błędów transient (`TIMEOUT`, `UPSTREAM_UNAVAILABLE`, HTTP 502/503/504) i nigdy przed wysłaniem pierwszego chunku streamu.
4. **Kontrolowany fallback:** jawna lista `fallbackChain` (np. `["gemini", "groq", "cloudflare-workers-ai"]`). Fallback uruchamia się wyłącznie na znormalizowanych błędach `RATE_LIMITED`, `QUOTA_EXCEEDED`, `TIMEOUT`, `UPSTREAM_UNAVAILABLE` i zapisuje `usedFallback: true` w rejestrze zużycia. Błędy `CONTENT_BLOCKED` lub `INVALID_REQUEST` NIE uruchamiają fallbacku.
5. **Max output length:** serwer zawsze narzuca twardy sufit `maxOutputTokens` (np. `512` dla planu darmowego, `1024-2048` dla rozszerzonego) niezależnie od parametru przesłanego z klienta.
6. **Normalizacja błędów:** każdy błąd dostawcy mapowany jest na `AiNormalizedErrorCode` (`RATE_LIMITED`, `QUOTA_EXCEEDED`, `TIMEOUT`, `PROVIDER_UNCONFIGURED`, `CONTENT_BLOCKED`, itd.), nigdy nie zwraca surowego stack trace ani nagłówków autoryzacyjnych upstream.

---

## 3. Bezpieczeństwo kluczy API i izolacja tenantów

1. **Przechowywanie sekretów:** wyłącznie Cloudflare Workers Secrets (`wrangler secret put GEMINI_API_KEY`, itd.) lub lokalny `.env.local` (ignorowany w `.gitignore`).
2. **Dostęp z przeglądarki:** klient komunikuje się wyłącznie z trasami `/api/ai-assistants/*` w tej samej domenie (`calcupdf.com`), przekazując krótkożyjący Firebase ID Token w nagłówku `Authorization: Bearer <token>`.
3. **Walidacja serwera:** backend weryfikuje token kryptograficznie (RS256 przeciwko kluczom publicznym Google) oraz sprawdza właściciela asystenta (`assistant.ownerUid === verifiedUid`) i aktywne limity przed każdym wywołaniem dostawcy.
4. **Ochrona przed nadużyciami:**
   - twardy limit rozmiaru payloadu (np. max 16 KB na wiadomość i historia ograniczona do ostatnich N tur);
   - Cloudflare WAF Rate Limiting na `/api/ai-assistants/*` (po włączeniu produkcyjnym przez właściciela);
   - brak możliwości wstrzyknięcia własnego `systemInstruction` z klienta w trybie publicznego udostępnienia bota - instrukcja systemowa jest zawsze czytana po stronie serwera z dokumentu asystenta.

---

## 4. Uczciwa analityka zużycia i 4 warstwy limitów

### 4.1. Cztery niezależne warstwy limitów

| Warstwa (`AiLimitScope`) | Co ogranicza | Źródło pomiaru |
|---|---|---|
| `provider_api_limit` | Rzeczywisty limit RPM/RPD/TPM u dostawcy (np. Gemini/Groq/OpenRouter) | Odpowiedź API dostawcy lub nagłówki limitów (jeśli dostępne) |
| `app_limit` | Globalny dzienny bezpiecznik kosztowy i zapytań dla całego CalcuPDF | Lokalny rejestr `ai_usage_daily/{dayUtc}` |
| `user_limit` | Dzienny limit wiadomości, tokenów oraz limit liczby asystentów per UID | `ai_user_quotas/{uid}` + `ai_usage_daily_user/{dayUtc}_{uid}` |
| `assistant_limit` | Limit wiadomości dziennie i `maxOutputTokens` dla konkretnego asystenta | Dokument asystenta + dzienny licznik per `assistantId` |

### 4.2. Uczciwe obliczanie procentu dziennego limitu

Funkcja `computeQuotaUtilizationPercent(used, limit)` zwraca:
- `null`, gdy limit nie jest zdefiniowany (UI pokazuje wtedy surową liczbę zużytych zapytań bez zmyślonego paska procentowego);
- liczbę w przedziale `0..100` z flagą `isEstimate: true` zawsze wtedy, gdy dostawca API nie udostępnia programowo salda limitu (np. wiele darmowych kluczy nie zwraca dokładnego pozostałego RPD w API). W interfejsie musi widnieć jawna etykieta **„Estymacja na podstawie lokalnego rejestru”** - nigdy nie udajemy, że to live saldo z panelu dostawcy.

### 4.3. Rejestr zużycia (`AiUsageLedgerRecord`)

Każde produkcyjne wywołanie zapisze po stronie serwera (Admin SDK / Worker) wpis w `ai_usage_ledger`:
- `dayUtc` (`YYYY-MM-DD`), `ownerUid`, `assistantId`, `provider`, `model`;
- `status` (`ok` / `error` / `rate_limited` / `timeout`);
- `inputTokens`, `outputTokens`, `latencyMs`, `estimatedCostUsd` (`null`, jeśli brak cennika modelu);
- bez zapisywania treści prywatnych rozmów użytkownika w logach analitycznych (privacy by default).

---

## 5. Projekt Panelu Operacji AI Administratora (docelowy w `/admin` i `/asystenci-ai`)

Panel administracyjny AI rozdzielony jest na 5 czytelnych modułów:

1. **Dostawcy AI (Providers):** status konfiguracji zmiennych środowiskowych (`configured: true/false` bez wartości kluczy), wybór domyślnego dostawcy i kolejności `fallbackChain`, testy łączności (uruchamiane wyłącznie ręcznie przez admina po podaniu kluczy).
2. **Zarządzanie API (API Management):** przypisanie modeli do tierów (`free_single`, `admin_test`, `pro`), konfiguracja `timeoutMs`, `maxRetries`, `maxOutputTokens`, wyłącznik awaryjny (global kill switch AI).
3. **Analityka zużycia (Usage Analytics):** dzienny/miesięczny wolumen zapytań, tokenów, rozkład po dostawcach, odsetek błędów i fallbacków - z wyraźnym rozróżnieniem między danymi z API dostawcy a lokalnym rejestrem.
4. **Dostęp użytkowników (User Access):** nadawanie i cofanie dostępu per `uid` (primary) z podglądem adresu e-mail z Firebase Auth, globalny przełącznik zamkniętej bety vs otwartego startu.
5. **Limity i polityki (Quotas & Guardrails):** edycja `app_limit`, domyślnego `user_limit` (1 darmowy asystent per UID), dziennego limitu wiadomości i tokenów oraz listy zablokowanych wzorców nadużyć.

---

## 6. Model danych Firestore i propozycja reguł bezpieczeństwa

> **WAŻNE (PHASE 18):** Poniższy projekt reguł jest wyłącznie specyfikacją architektoniczną. Plik produkcyjny `firestore.rules` NIE został zmodyfikowany ani wdrożony w PHASE 18.

### 6.1. Kolekcje Firestore

| Kolekcja / ścieżka | Klucz dokumentu | Właściciel / cel |
|---|---|---|
| `ai_assistants/{assistantId}` | losowy ID lub `free_{uid}` dla darmowego slotu | Konfiguracja asystenta (`ownerUid`, `status`, `plan`, `draft`, `maxOutputTokens`) |
| `ai_user_quotas/{uid}` | **Firebase `uid`** | Limity i uprawnienia użytkownika (`maxAssistants: 1`, `activeAssistantIds`, `dailyMessageLimit`, `accessGrantedByAdminUid`) |
| `ai_usage_ledger/{eventId}` | serwerowe ID | Rejestr zapytań (zapis WYŁĄCZNIE po stronie serwera / Admin SDK; brak zapisu z klienta) |
| `ai_platform_config/runtime` | singleton `runtime` | Globalny kill switch, domyślny dostawca, bezpiecznik dzienny (odczyt/zapis tylko admin) |

### 6.2. Atomowe egzekwowanie zasady „1 darmowy asystent na 1 UID”

Aby wykluczyć wyścig (race condition) przy jednoczesnym kliknięciu „Utwórz asystenta” w dwóch kartach przeglądarki:

1. **Wzór deterministycznego ID dokumentu (najprostszy i w pełni atomowy w Firestore Rules):**
   - Dla planu darmowego (`plan == "free_single"`) ID dokumentu w `ai_assistants` MUSI mieć postać dokładnie `free_${request.auth.uid}`.
   - Firestore gwarantuje unikalność klucza dokumentu na poziomie bazy, więc użytkownik o danym `uid` fizycznie nie może utworzyć drugiego dokumentu z `plan == "free_single"`, nawet bez zewnętrznego locka!
2. **Dodatkowa weryfikacja w transakcji serwerowej (API `/api/ai-assistants`):**
   - Serwer sprawdza w jednej transakcji dokument `ai_user_quotas/{uid}` oraz istnienie `ai_assistants/free_{uid}`, odrzucając próbę przekroczenia limitu kodem HTTP `409 Conflict` / `403 Forbidden`.

### 6.3. Propozycja reguł Firestore (Deny-by-Default - DO WDROŻENIA W KOLEJNEJ FAZIE)

```rules
// PROPOZYCJA ARCHITEKTONICZNA - NIE WDRAŻAĆ BEZ TESTÓW W EMULATORZE FIRESTORE

function isSignedIn() {
  return request.auth != null && request.auth.uid != null;
}

function isAiAdmin() {
  return isSignedIn() && request.auth.token.admin == true;
}

// 1. Konfiguracje asystentów - ścisła izolacja per ownerUid + limit 1 darmowego asystenta per UID
match /ai_assistants/{assistantId} {
  allow read: if isAiAdmin()
    || (isSignedIn() && resource.data.ownerUid == request.auth.uid);

  allow create: if isAiAdmin()
    || (
      isSignedIn()
      && request.resource.data.ownerUid == request.auth.uid
      && request.resource.data.plan == "free_single"
      && assistantId == ("free_" + request.auth.uid)
      && exists(/databases/$(database)/documents/ai_user_quotas/$(request.auth.uid))
      && get(/databases/$(database)/documents/ai_user_quotas/$(request.auth.uid)).data.maxAssistants >= 1
    );

  allow update: if isAiAdmin()
    || (
      isSignedIn()
      && resource.data.ownerUid == request.auth.uid
      && request.resource.data.ownerUid == resource.data.ownerUid
      && request.resource.data.plan == resource.data.plan
      && request.resource.data.maxOutputTokens == resource.data.maxOutputTokens
    );

  allow delete: if isAiAdmin()
    || (isSignedIn() && resource.data.ownerUid == request.auth.uid);
}

// 2. Kwoty i uprawnienia użytkownika - użytkownik może tylko odczytać własny dokument, nigdy zmieniać limitów
match /ai_user_quotas/{uid} {
  allow read: if isAiAdmin() || (isSignedIn() && request.auth.uid == uid);
  allow write: if isAiAdmin();
}

// 3. Rejestr zużycia - całkowicie zablokowany dla zapisu z klienta (tylko Admin SDK / serwer)
match /ai_usage_ledger/{eventId} {
  allow read: if isAiAdmin();
  allow write: if false;
}

// 4. Konfiguracja globalna platformy AI - tylko administrator
match /ai_platform_config/{docId} {
  allow read, write: if isAiAdmin();
}
```

### 6.4. Plan testów Firestore Emulatora (przed przyszłym wdrożeniem reguł)

> Uwaga środowiskowa: w obecnym kontenerze brak JRE (`java`), więc testy emulatora Firestore pozostają **BLOCKED / NOT RUN** do wykonania lokalnie u właściciela lub w CI z zainstalowanym Java + `firebase-tools`.

Lista przypadków obowiązkowych przed wdrożeniem reguł:
1. **Guest (`auth == null`):** `read`/`write` na wszystkich 4 kolekcjach -> `PERMISSION_DENIED`.
2. **Zwykły użytkownik bez wpisu w `ai_user_quotas/{uid}`:** próba utworzenia `ai_assistants/free_{uid}` -> `PERMISSION_DENIED`.
3. **Uprawniony użytkownik (`maxAssistants: 1`):**
   - utworzenie `ai_assistants/free_{uid}` -> `ALLOW`;
   - próba utworzenia drugiego asystenta pod innym ID `ai_assistants/second_bot` -> `PERMISSION_DENIED`;
   - próba podniesienia własnego `maxOutputTokens` lub zmiany `plan` na `pro` -> `PERMISSION_DENIED`;
   - próba edycji własnego `ai_user_quotas/{uid}` -> `PERMISSION_DENIED`.
4. **Izolacja między tenantami:** użytkownik A próbuje odczytać, zmodyfikować lub usunąć `ai_assistants/free_{uidB}` -> `PERMISSION_DENIED`.
5. **Ochrona ledger:** dowolny użytkownik próbuje zapisać fałszywy wpis w `ai_usage_ledger` -> `PERMISSION_DENIED`.
6. **Admin (`token.admin == true`):** odczyt i zarządzanie konfiguracją oraz kwotami -> `ALLOW`.

---

## 7. Kolejne etapy (poza zakresem PHASE 18)

1. Wdrożenie i przetestowanie w emulatorze powyższych reguł Firestore oraz indeksów.
2. Konfiguracja kluczy dostawców jako Cloudflare Workers Secrets (`GEMINI_API_KEY`, opcjonalnie `GROQ_API_KEY` / `OPENROUTER_API_KEY`).
3. Implementacja produkcyjnych adapterów `src/lib/aiProviders/*` zgodnych z `AiProviderAdapter` oraz endpointu streamującego `/api/ai-assistants/chat`.
4. Aktywacja reguły Cloudflare WAF Rate Limiting dla `/api/ai-assistants/*` przed otwarciem zamkniętej bety dla pierwszych zaproszonych użytkowników.

---

## 8. Aktualizacja PHASE 20 - Assistant Studio (zaimplementowany kontrakt)

W ramach PHASE 20 wdrożono produkcyjny fundament tworzenia profili asystentów i zarządzania dostępem po stronie serwera (szczegóły w `docs/PHASE20-ASSISTANT-STUDIO.md`):

- **Kolekcje Firestore (PHASE 20):**
  - `assistant_access/{uid}` - stan dostępu (`not_granted | active | suspended | revoked`) oraz stan limitu (`entitlementSlots: 1`, `entitlementConsumed`, `entitlementGeneration`).
  - `assistant_profiles/{uid}` - pojedynczy profil darmowego asystenta (`schemaVersion: 1`, `runtimeStatus: "profile_saved_runtime_pending"`), zapisywany atomowo z warunkiem `currentDocument.exists=false`.
  - `assistant_admin_audit/{operationId}` - rejestr zmian uprawnień, podglądów profilu i resetów limitu wykonywanych przez administratora.
- **Endpointy API (PHASE 20):**
  - `GET /api/ai-assistants/access` - weryfikacja RS256 dla administratorów (`admin_preview`) oraz użytkowników z aktywnym dostępem (`user_active`).
  - `GET / POST / PATCH /api/ai-assistants/profile` - odczyt, atomowe utworzenie (max 1 darmowy asystent na UID), edycja i archiwizacja własnego profilu.
  - `GET / POST /api/admin/assistants/access` oraz `GET /api/admin/assistants/profile?uid=` - panel zarządzania dostępem po Firebase UID w `/admin` (`Asystenci AI - Dostep`).
- **Kompatybilność z PHASE 19 i PHASE 21:** opcjonalne pole `preferredModelId` akceptuje wyłącznie publiczne identyfikatory z `AI_MODEL_CATALOG`; silnik rozmów czatu zostanie aktywowany w PHASE 21.

---

## 9. Aktualizacja PHASE 21 - AI Runtime & Customer Chat (fail-closed)

W ramach PHASE 21 dodano bezpieczny silnik rozmow i publikacji (szczegoly w `docs/PHASE21-AI-RUNTIME-AND-CUSTOMER-CHAT.md`):

- **Flagi srodowiskowe (fail-closed):** `AI_RUNTIME_ENABLED=false`, `AI_PUBLIC_CHAT_ENABLED=false`, `AI_STREAMING_ENABLED=true`, `AI_CONVERSATION_PERSISTENCE_ENABLED=false`, `AI_USAGE_LIMITS_ENABLED=true`.
- **4 adaptery dostawcow (`src/lib/aiRuntimeAdapters.ts`):** `gemini`, `groq`, `cloudflare_workers_ai`, `openrouter` z walidacja URL/modelu, SSE streamingiem tam gdzie dostawca go wspiera oraz uczciwym `usageSource` (`provider_reported | estimated | missing`).
- **Router wielokluczowy i 12-sekcyjny Prompt Builder:** `src/lib/aiRuntimeRouter.ts` (brak petli wewnatrz tej samej `quotaGroupId` na 429, brak retry na 401/403) oraz `src/lib/assistantPromptBuilder.ts` (7-poziomowa hierarchia + delimitery `<business_data>`).
- **Atomowe limity i kill switche (`src/lib/aiRuntimeQuotas.ts`):** 7 warstw kontroli z cyklem `reserve -> settle | release` i TTL.
- **Publiczny czat `/a/[publicId]` i tokeny SHA-256 (`src/lib/aiRuntimePublishing.ts`):** 256-bitowy losowy token przechowywany wylacznie jako hash SHA-256, `noindex, nofollow`, wykluczenie z `sitemap.xml`, zsanetyzowany `PublicAssistantDto` bez `ownerUid`.
- **Bramka publikacji:** publiczny czat pozostaje zablokowany do czasu przejscia testow Firestore Emulatora, Workerd, konfiguracji WAF, sekretow dostawcow i zatwierdzenia `docs/PRIVACY-POLICY-AI-PROPOSAL.md`.

---

## 10. Aktualizacja PHASE 22 - Knowledge Base & RAG (fail-closed)

W ramach PHASE 22 dodano wielodostepowa Baze wiedzy i pipeline RAG kompatybilny z Cloudflare Workers (szczegoly w `docs/PHASE22-KNOWLEDGE-BASE-RAG.md`):

- **Flagi srodowiskowe (domyslnie `false`):** `AI_KNOWLEDGE_BASE_ENABLED`, `AI_DOCUMENT_UPLOAD_ENABLED`, `AI_DOCUMENT_PROCESSING_ENABLED`, `AI_VECTOR_SEARCH_ENABLED`, `AI_RAG_RUNTIME_ENABLED`.
- **Bezpieczenstwo plikow i izolacja tenanta:** `src/lib/knowledgeFileSecurity.ts` (magic bytes, blokada exe/HTML/SVG/makr/encrypted PDF, anti-ZIP-bomb, anti-XXE, neutralizacja formul CSV, HMAC-SHA256 `tenantScope`) oraz `src/lib/knowledgeStorage.ts` (`CloudflareR2StorageAdapter` z wymuszonym prefiksem `knowledge/{tenantScope}/{assistantId}/`).
- **Ekstrakcja i chunking (Web API `DecompressionStream`):** `src/lib/knowledgeIngestion.ts` (TXT, MD, CSV, DOCX, PDF FlateDecode, uczciwa detekcja `requiresOcr: true` dla skanow, chunking swiadomy struktury i oddzielne chunki dla FAQ/faktow).
- **Embeddingi i Vectorize:** `src/lib/knowledgeVectors.ts` (`@cf/baai/bge-m3` 1024-dim, `gemini-embedding-001` 768-dim, `areEmbeddingProfilesCompatible`, `CloudflareVectorizeAdapter`, wyszukiwanie hybrydowe semantic+lexical/SKU oraz interfejs rerankera).
- **Pipeline i API:** `src/lib/knowledgePipeline.ts` (atomowa podmiana wersji z rollbackiem, idempotentne usuwanie) oraz endpointy `/api/ai-assistants/knowledge`, `/api/ai-assistants/knowledge/upload`, `/api/ai-assistants/knowledge/[documentId]`, `/api/admin/knowledge-config`.
- **Prompt i UI:** sekcja 13 `<knowledge_base>` w `src/lib/assistantPromptBuilder.ts`, panel `src/components/AssistantKnowledgeBasePanel.tsx` w `/asystenci-ai`, zweryfikowane rozwijane cytaty w `src/components/PublicAssistantChatClient.tsx` oraz podglad flag i bindingow w `src/components/AdminAiRuntimeTab.tsx`.
- **Status wdrozenia:** brak zmian w `wrangler.jsonc` i `firestore.rules`; wymagane reczne utworzenie R2, Vectorize i bindingu AI oraz trwalego repozytorium metadanych Firestore przed wlaczeniem produkcyjnym.

---

## 11. Aktualizacja PHASE 23 - AI Agent Capabilities & Human Handoff (fail-closed)

W ramach PHASE 23 rozszerzono architekture Asystentow AI o kontrolowane narzedzia serwerowe, przechwytywanie leadow i kolejke przekazania spraw czlowiekowi (szczegoly w `docs/PHASE23-AGENT-CAPABILITIES-AND-HANDOFF.md`):

- **Flagi srodowiskowe (domyslnie `false`):** `AI_AGENT_TOOLS_ENABLED`, `AI_LEAD_CAPTURE_ENABLED`, `AI_HUMAN_HANDOFF_ENABLED`, `AI_NOTIFICATIONS_ENABLED`, `AI_AUTOMATIONS_ENABLED`.
- **Rejestr 7 zatwierdzonych narzedzi (`src/lib/agentToolRegistry.ts`):** 4 narzedzia `READ_ONLY` (`search_knowledge_base`, `get_business_information`, `search_products_and_services`, `get_faq_answer`), 2 narzedzia `INTERNAL_WRITE` wymagajace jawnej zgody i tokenu potwierdzenia (`create_customer_lead`, `request_human_handoff`) oraz `get_handoff_status` z izolacja sesji.
- **Potwierdzenia jednorazowe i wykonawca (`src/lib/agentConfirmation.ts`, `src/lib/agentToolExecutor.ts`):** kryptograficzny token zwiazany z `sessionHash + assistantId + actionId + payloadHash + expiresAt + nonce`, walidacja schematu i zakazanych kluczy, timeouty, limity oraz audyt samych metadanych.
- **Magazyn spraw i powiadomienia (`src/lib/agentCaseStore.ts`, `src/lib/agentNotifications.ts`):** statusy leadow (8) i handoff (6 z poczatkowym `waiting_for_human`), flaga `aiSummaryVerified: false`, idempotencja oraz opcjonalne powiadomienia Resend/Telegram (domyslnie wylaczone, z `dead_letter`).
- **API i UI:** endpointy `/api/ai-assistants/agent/tools`, `/api/ai-assistants/agent/confirm`, `/api/ai-assistants/cases`, `/api/admin/agent-operations`, strona wlasciciela `/asystenci-ai/sprawy` (`noindex, nofollow`), modal swiadomej zgody w `PublicAssistantChatClient.tsx` oraz sekcja kill switchy `AdminAgentOperationsPanel.tsx` w `/admin`.




---

## 12. Aktualizacja PHASE 23.2 - Unified AI Control Center

- Wszystkie moduly AI (Provider Manager, Legacy Lisek Keys, Lisek AI config, Model Catalog, Feature Profiles, Limits, Honest Usage Analytics, Assistant Access/Runtime i Agent Operations) zostaly skupione w jednej sekcji panelu administratora: **`/admin -> Ustawienia systemowe -> Sztuczna inteligencja`** (`src/components/AdminAiControlCenter.tsx`).
- Zrodlo prawdy dla profili funkcji (`lisek`, `customer_assistants`, `knowledge_embeddings`, `agent_tools`, `admin_testing`), walidacji zgodnosci modeli (`validateModelCompatibility`) i globalnego kill switcha znajduje sie w `src/lib/aiControlCenter.ts` oraz API `/api/admin/ai-control-center`.
- Pelny raport: `docs/PHASE23-2-UNIFIED-AI-CONTROL-CENTER.md` (status: `CONDITIONAL GO - CENTRAL PANEL READY, EXTERNAL CONFIGURATION REMAINS`).

---

## 13. Aktualizacja Mega Rebuild Phase 2 (2026-12-25)

- **Bezpieczenstwo i RBAC:** zamknieto publiczny odczyt `app_settings/assistant_access` w `firestore.rules` (do `isAdmin()`), usunieto klientowy bypass z `AiAssistantsPageClient.tsx` i zsynchronizowano `adminConfig.ts` oraz `AdminAssistantAccessTab.tsx` z serwerowym API zaproszen RBAC.
- **Trwala persystencja Firestore:** zaimplementowano realne `getBusinessProfile` / `upsertBusinessProfile` w `src/lib/assistantFirestoreRest.ts` (fail-closed HTTP `503` w razie braku adaptera), dodano `src/lib/aiDurablePersistence.ts` oraz pelne reguly najmniej uprzywilejowane w `firestore.rules` (bez deployu produkcyjnego).
- **Provider Manager, Streaming Fallback & Lisek AI:** `src/lib/aiRuntimeRouter.ts` obsluguje wielokluczowe przejscie z circuit breakerem per `quotaGroupId` oraz prawdziwy pre-first-chunk streaming fallback w `streamAssistantTurn()`. `/api/ai/route.ts` (Lisek AI) zostal zunifikowany z centralnym Provider Managerem.
- **Prompt Builder v2, 12 ustawien stylu, 7 presetow i Safe Markdown:** `src/lib/assistantRolePresets.ts`, `src/lib/assistantPromptBuilder.ts` (`resolveAssistantGenerationParams`) oraz bez-HTML `src/components/AssistantMarkdownMessage.tsx` podpiety we wszystkich widokach czatu.
- **Two-Panel Workspace + 8-Step Studio:** nowy `src/components/AssistantWorkspaceView.tsx` (desktop 2 panele + mobile drawer) i rozszerzony 8-krokowy `src/components/AssistantStudioWizard.tsx`.
- **Release Gates:** 4 bramki zewnetrzne w `src/lib/aiRuntimeFlags.ts` (`AI_RELEASE_FIRESTORE_VERIFIED`, `AI_RELEASE_WORKERD_VERIFIED`, `AI_RELEASE_WAF_CONFIGURED`, `AI_RELEASE_PRIVACY_APPROVED`) pozostaja domyslnie `false` (fail-closed).
- **Pelny raport wdrozenia:** `docs/MASTER-REBUILD-PHASE-2-BLOG-AI-HOMEPAGE.md`.

