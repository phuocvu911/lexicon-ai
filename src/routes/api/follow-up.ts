// Follow-up chat endpoint — answers questions grounded in the same session's
// agent outputs (intake, facts, retrieval, assessment, critique, report) and
// the regulatory corpus. Streams plain text chunks.

import { createFileRoute } from "@tanstack/react-router";
import { REGULATORY_CORPUS } from "@/lib/corpus";

const AI_GATEWAY = "https://api.mistral.ai/v1/chat/completions";
const MODELS = [
  "mistral-large-latest",
  "mistral-small-latest",
] as const;

function mistralHeaders(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
}

function shouldRetryModel(status: number, body: string) {
  return (
    status === 402 ||
    status === 404 ||
    status === 429 ||
    status >= 500 ||
    /insufficient_quota|capacity|rate.?limit/i.test(body)
  );
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface FollowUpInput {
  session: {
    intake?: unknown;
    facts?: unknown;
    retrieval?: { selected_chunk_ids?: string[] } | unknown;
    assessment?: unknown;
    critique?: unknown;
    report?: unknown;
  };
  messages: ChatMessage[];
  document_excerpt?: string;
}

export const Route = createFileRoute("/api/follow-up")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.MISTRAL_API_KEY;
        if (!apiKey) {
          return new Response("MISTRAL_API_KEY not configured", { status: 500 });
        }

        const body = (await request.json()) as FollowUpInput;
        const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
        if (!messages.length) {
          return new Response("messages required", { status: 400 });
        }

        const ids: string[] =
          (body.session?.retrieval as { selected_chunk_ids?: string[] } | undefined)
            ?.selected_chunk_ids ?? [];
        const selected = REGULATORY_CORPUS.filter((c) => ids.includes(c.id));
        const corpusContext = (selected.length ? selected : REGULATORY_CORPUS.slice(0, 6))
          .map((c) => `[${c.id}] (${c.source}) ${c.title} — ${c.citation}\n${c.text}`)
          .join("\n\n");

        const systemPrompt = `You are the Lexicon Follow-up Agent. The user has already received a preliminary EU AI Act assessment for their use case. Answer follow-up questions using ONLY the session context below and the regulatory corpus chunks. Rules:
- Stay grounded. If the answer is not in the session or corpus, say so and suggest what information is missing.
- Distinguish Facts (from uploaded docs) from Assumptions (inference) when relevant.
- Cite corpus chunks by their citation string (e.g. "AI Act Art. 6(2)") when you rely on them.
- Be concise and practical. Markdown allowed.
- End any answer that gives regulatory guidance with: "_Not legal advice._"

=== Session: intake ===
${JSON.stringify(body.session?.intake ?? null)}

=== Session: extracted facts ===
${JSON.stringify(body.session?.facts ?? null)}

=== Session: assessment ===
${JSON.stringify(body.session?.assessment ?? null)}

=== Session: critique ===
${JSON.stringify(body.session?.critique ?? null)}

=== Session: report ===
${JSON.stringify(body.session?.report ?? null)}

=== Uploaded document (excerpt) ===
${(body.document_excerpt ?? "").slice(0, 6000)}

=== Regulatory corpus (selected) ===
${corpusContext}`;

        let upstream: Response | null = null;
        let lastError = "No AI response returned";

        for (const model of MODELS) {
          const candidate = await fetch(AI_GATEWAY, {
            method: "POST",
            headers: mistralHeaders(apiKey),
            body: JSON.stringify({
              model,
              stream: true,
              messages: [
                { role: "system", content: systemPrompt },
                ...messages.map((m) => ({ role: m.role, content: m.content })),
              ],
            }),
          });

          if (!candidate.ok || !candidate.body) {
            const txt = await candidate.text();
            lastError = `AI gateway error ${candidate.status}: ${txt}`;
            if (shouldRetryModel(candidate.status, txt) && model !== MODELS[MODELS.length - 1]) {
              continue;
            }
            return new Response(lastError, { status: 502 });
          }

          upstream = candidate;
          break;
        }

        if (!upstream?.body) {
          return new Response(lastError, { status: 502 });
        }

        const stream = new ReadableStream({
          async start(controller) {
            const reader = upstream.body!.getReader();
            const decoder = new TextDecoder();
            const enc = new TextEncoder();
            let buf = "";
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += decoder.decode(value, { stream: true });
                let idx;
                while ((idx = buf.indexOf("\n")) !== -1) {
                  const line = buf.slice(0, idx).trim();
                  buf = buf.slice(idx + 1);
                  if (!line.startsWith("data:")) continue;
                  const payload = line.slice(5).trim();
                  if (payload === "[DONE]") {
                    controller.close();
                    return;
                  }
                  try {
                    const json = JSON.parse(payload);
                    const delta = json?.choices?.[0]?.delta?.content;
                    if (typeof delta === "string" && delta.length) {
                      controller.enqueue(enc.encode(delta));
                    }
                  } catch {
                    /* ignore */
                  }
                }
              }
            } catch (e) {
              const msg = e instanceof Error ? e.message : "stream error";
              controller.enqueue(enc.encode(`\n\n[error: ${msg}]`));
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
