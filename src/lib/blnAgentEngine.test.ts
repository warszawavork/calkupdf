import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyGroqModels,
  collectKeysByProvider,
  extractApiErrorMessage,
  extractGeminiResponseText,
  parseImageInput,
  rankGeminiModels,
  runBlnAgentCompletion,
  sanitizeApiKey,
} from "./blnAgentEngine";

describe("blnAgentEngine", () => {
  it("ranks live Gemini 3.x and latest aliases ahead of deprecated 2.5/2.0 models", () => {
    const ranked = rankGeminiModels([
      "models/gemini-2.0-flash",
      "models/gemini-2.5-flash",
      "models/gemini-2.5-flash-lite",
      "models/gemini-3.8-flash",
      "models/gemini-3-flash-preview",
      "models/gemini-flash-latest",
      "models/text-embedding-004",
      "models/imagen-3.0-generate-002",
      "models/gemini-2.5-flash-preview-tts",
      "models/gemini-2.5-flash-image-preview",
    ]);

    assert.equal(ranked[0], "gemini-flash-latest");
    assert.ok(ranked.indexOf("gemini-3.8-flash") < ranked.indexOf("gemini-2.5-flash"));
    assert.ok(ranked.indexOf("gemini-3-flash-preview") < ranked.indexOf("gemini-2.5-flash"));
    assert.equal(ranked.includes("text-embedding-004"), false);
    assert.equal(ranked.includes("imagen-3.0-generate-002"), false);
    assert.equal(ranked.includes("gemini-2.5-flash-preview-tts"), false);
    assert.equal(ranked.includes("gemini-2.5-flash-image-preview"), false);
  });

  it("classifies Groq vision models including qwen/qwen3.8-27b and excludes audio/guard models", () => {
    const classified = classifyGroqModels([
      "whisper-large-v3",
      "meta-llama/llama-guard-4-12b",
      "llama-3.3-70b-versatile",
      "openai/gpt-oss-20b",
      "qwen/qwen3.8-27b",
      "meta-llama/llama-4-scout-17b-16e-instruct",
    ]);

    assert.equal(classified.visionModels[0], "qwen/qwen3.8-27b");
    assert.ok(classified.visionModels.includes("meta-llama/llama-4-scout-17b-16e-instruct"));
    assert.equal(classified.visionModels.includes("whisper-large-v3"), false);
    assert.equal(classified.textModels[0], "llama-3.3-70b-versatile");
    assert.equal(classified.textModels.includes("meta-llama/llama-guard-4-12b"), false);
  });

  it("sanitizes pasted API keys and auto-routes AIza/gsk_ even if pasted in wrong field", () => {
    assert.equal(sanitizeApiKey('  "AIzaSyTestKey12345" \n'), "AIzaSyTestKey12345");
    const keys = collectKeysByProvider(
      {
        gemini: "gsk_pastedInGeminiBox12345",
        groq: "AIzaSyPastedInGroqBox12345",
      },
      {}
    );
    assert.deepEqual(keys.geminiKeys, ["AIzaSyPastedInGroqBox12345"]);
    assert.deepEqual(keys.groqKeys, ["gsk_pastedInGeminiBox12345"]);
  });

  it("preserves exact MIME type from PNG/WEBP/JPEG data URLs", () => {
    const payload = "A".repeat(120);
    const png = parseImageInput(`data:image/png;base64,${payload}`);
    assert.ok(png);
    assert.equal(png.mimeType, "image/png");
    assert.equal(png.base64, payload);

    const webp = parseImageInput(`data:image/webp;base64,${payload}`);
    assert.ok(webp);
    assert.equal(webp.mimeType, "image/webp");
  });

  it("skips Gemini thought parts and returns only the real answer text", () => {
    const res = extractGeminiResponseText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: "Internal reasoning chain..." },
              { text: "Widzę otwarty panel CalcuPDF." },
            ],
          },
          finishReason: "STOP",
        },
      ],
    });
    assert.equal(res.text, "Widzę otwarty panel CalcuPDF.");
  });

  it("extracts readable JSON error messages from upstream responses", () => {
    const msg = extractApiErrorMessage(
      404,
      JSON.stringify({ error: { code: 404, message: "Model is no longer available to new users." } })
    );
    assert.equal(msg, "HTTP 404: Model is no longer available to new users.");
  });

  it("skips deprecated 2.5 models returning 404 and succeeds on live Gemini Vision model", async () => {
    const calledUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      calledUrls.push(url);

      if (url.includes("/v1beta/models?")) {
        return new Response(
          JSON.stringify({
            models: [
              { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
              { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("gemini-3.8-flash:generateContent")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: "Thinking..." },
                    { text: "Widzę Twój ekran: to okno BLN Agent." },
                  ],
                },
                finishReason: "STOP",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: { code: 404, message: "This model is no longer available." } }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await runBlnAgentCompletion({
      messages: [{ role: "user", content: "widzisz ekran?" }],
      screenImageBase64: `data:image/png;base64,${"B".repeat(140)}`,
      customKeys: { gemini: "AIzaSyValidTestKey123456" },
      env: {},
      fetchImpl: mockFetch,
    });

    assert.equal(result.ok, true);
    assert.equal(result.visionUsed, true);
    assert.equal(result.engine, "gemini-3.8-flash-vision");
    assert.equal(result.reply, "Widzę Twój ekran: to okno BLN Agent.");
    assert.ok(calledUrls.some((u) => u.includes("gemini-3.8-flash:generateContent")));
  });

  it("falls back to live Groq Vision (qwen/qwen3.8-27b) when Gemini fails and never falls back to text-only", async () => {
    const groqModelsCalled: string[] = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response(JSON.stringify({ error: { message: "No longer available" } }), {
          status: 404,
        });
      }
      if (url.includes("api.groq.com/openai/v1/models")) {
        return new Response(
          JSON.stringify({
            data: [{ id: "qwen/qwen3.8-27b" }, { id: "llama-3.3-70b-versatile" }],
          }),
          { status: 200 }
        );
      }
      if (url.includes("api.groq.com/openai/v1/chat/completions")) {
        const body = JSON.parse(String(init?.body || "{}")) as { model?: string };
        groqModelsCalled.push(String(body.model || ""));
        if (body.model === "qwen/qwen3.8-27b") {
          return new Response(
            JSON.stringify({ choices: [{ message: { content: "Groq Vision widzi ekran!" } }] }),
            { status: 200 }
          );
        }
        return new Response("unexpected model", { status: 400 });
      }
      return new Response("not found", { status: 404 });
    };

    const result = await runBlnAgentCompletion({
      messages: [{ role: "user", content: "Opisz ekran" }],
      screenImageBase64: `data:image/jpeg;base64,${"C".repeat(140)}`,
      customKeys: { gemini: "AIzaSyExpiredKey123456", groq: "gsk_LiveGroqKey123456" },
      env: {},
      fetchImpl: mockFetch,
    });

    assert.equal(result.ok, true);
    assert.equal(result.visionUsed, true);
    assert.equal(result.engine, "groq-qwen/qwen3.8-27b");
    assert.deepEqual(groqModelsCalled, ["qwen/qwen3.8-27b"]);
  });

  it("prioritizes GitHub Models (GPT-4.1 Vision) when github_pat_ token is provided", async () => {
    let calledUrl = "";
    let sentModel = "";
    const mockFetch: typeof fetch = async (input, init) => {
      calledUrl = typeof input === "string" ? input : input.toString();
      const body = JSON.parse(String(init?.body || "{}")) as { model?: string };
      sentModel = String(body.model || "");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "GitHub Models GPT-4.1 widzi cały Twój ekran!" } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await runBlnAgentCompletion({
      messages: [{ role: "user", content: "Co widzisz na ekranie?" }],
      screenImageBase64: `data:image/jpeg;base64,${"D".repeat(140)}`,
      customKeys: { github: "github_pat_TestToken1234567890" },
      env: {},
      fetchImpl: mockFetch,
    });

    assert.equal(result.ok, true);
    assert.equal(result.visionUsed, true);
    assert.equal(calledUrl, "https://models.github.ai/inference/chat/completions");
    assert.equal(sentModel, "openai/gpt-4.1");
    assert.equal(result.engine, "github-openai/gpt-4.1-vision");
  });
});
