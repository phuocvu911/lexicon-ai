// Streaming server route that orchestrates the 6-agent assessment pipeline.
// Streams NDJSON events as each agent completes so the UI can show progress.

import { createFileRoute } from "@tanstack/react-router";
import { REGULATORY_CORPUS, type CorpusChunk } from "@/lib/corpus";

const AI_GATEWAY = "https://api.mistral.ai/v1/chat/completions";
const MODELS = [
  "mistral-large-latest",
  "mistral-small-latest",
] as const;

function mistralHeaders(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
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

type Role = "system" | "user" | "assistant";
interface ChatMsg { role: Role; content: string }

function extractJsonObject(text: string): string {
  // Strip ```json fences if present.
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  // Find the first balanced { ... } block.
  const start = candidate.indexOf("{");
  if (start === -1) throw new Error("No JSON object found in model output");
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return candidate.slice(start, i + 1);
    }
  }
  throw new Error("Unbalanced JSON in model output");
}

async function callJSON<T>(
  messages: ChatMsg[],
  schemaName: string,
  schema: Record<string, unknown>,
  opts?: { maxTokens?: number; timeoutMs?: number; preferSmall?: boolean },
): Promise<T> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) throw new Error("MISTRAL_API_KEY is not configured");

  const schemaInstruction: ChatMsg = {
    role: "system",
    content: `You MUST respond with a single valid JSON object that strictly conforms to the following JSON Schema for "${schemaName}". Output ONLY the JSON object — no prose, no markdown fences, no commentary. All required fields must be present. Use the exact field names and enum values from the schema.\n\nSchema:\n${JSON.stringify(schema)}`,
  };
  const augmented: ChatMsg[] = [schemaInstruction, ...messages];
  const maxTokens = opts?.maxTokens ?? 4000;
  const timeoutMs = opts?.timeoutMs ?? 75_000;
  const modelOrder: readonly string[] = opts?.preferSmall
    ? ["mistral-small-latest", "mistral-large-latest"]
    : MODELS;

  let lastError = "No AI response returned";

  for (const model of modelOrder) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(AI_GATEWAY, {
        method: "POST",
        headers: mistralHeaders(apiKey),
        body: JSON.stringify({
          model,
          messages: augmented,
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: maxTokens,
        }),
        signal: ctrl.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      const aborted = (e as Error)?.name === "AbortError";
      lastError = aborted
        ? `Model ${model} timed out after ${Math.round(timeoutMs / 1000)}s`
        : `Model ${model} request failed: ${(e as Error).message}`;
      if (model !== modelOrder[modelOrder.length - 1]) continue;
      throw new Error(lastError);
    }
    clearTimeout(timer);

    if (!res.ok) {
      const txt = await res.text();
      lastError = `AI gateway error ${res.status}: ${txt}`;
      if (shouldRetryModel(res.status, txt) && model !== modelOrder[modelOrder.length - 1]) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = await res.json();
    const content: string | undefined = data?.choices?.[0]?.message?.content;
    if (!content) {
      lastError = `No content returned from model ${model}`;
      if (model !== modelOrder[modelOrder.length - 1]) continue;
      throw new Error(lastError);
    }

    try {
      return JSON.parse(content) as T;
    } catch {
      try {
        const extracted = extractJsonObject(content);
        return JSON.parse(extracted) as T;
      } catch {
        lastError = `Model ${model} returned invalid JSON`;
        if (model !== modelOrder[modelOrder.length - 1]) continue;
        throw new Error(lastError);
      }
    }
  }

  throw new Error(lastError);
}

// ---------- Agent schemas ----------

const intakeSchema = {
  type: "object",
  properties: {
    doc_type: { type: "string", enum: ["technical-spec", "vendor-whitepaper", "policy-doc", "process-note", "mixed", "unclear"] },
    summary: { type: "string", description: "2-3 sentence summary of the uploaded material." },
    detected_artefacts: { type: "array", items: { type: "string" }, description: "Notable artefacts (datasets, models, workflows) named in the doc." },
  },
  required: ["doc_type", "summary", "detected_artefacts"],
  additionalProperties: false,
};

const factSchema = {
  type: "object",
  properties: {
    purpose: { type: "string" },
    intended_users: { type: "string" },
    affected_persons: { type: "string" },
    sector: { type: "string" },
    input_data: { type: "string" },
    outputs: { type: "string" },
    automation_level: { type: "string", enum: ["fully-automated", "human-in-the-loop", "human-on-the-loop", "advisory", "unclear"] },
    human_oversight: { type: "string" },
    deployment_context: { type: "string", description: "Where/how the system is deployed: org type, geography, integration point, lifecycle stage." },
    impact_on_people: { type: "string", description: "Plausible impact on affected persons: rights, opportunities, safety, fairness, severity & reversibility." },
    uses_gpai: { type: "string", enum: ["yes", "no", "unclear"] },
    generates_ai_content: { type: "string", enum: ["yes", "no", "unclear"] },
    uncertainties: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          reason: { type: "string" },
        },
        required: ["field", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["purpose", "intended_users", "affected_persons", "sector", "input_data", "outputs", "automation_level", "human_oversight", "deployment_context", "impact_on_people", "uses_gpai", "generates_ai_content", "uncertainties"],
  additionalProperties: false,
};

const retrievalSchema = {
  type: "object",
  properties: {
    selected_chunk_ids: { type: "array", items: { type: "string" } },
    rationale: { type: "string" },
  },
  required: ["selected_chunk_ids", "rationale"],
  additionalProperties: false,
};

const assessmentSchema = {
  type: "object",
  properties: {
    ai_system_definition: {
      type: "object",
      properties: {
        is_ai_system: { type: "string", enum: ["yes", "no", "uncertain"] },
        reasoning: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["is_ai_system", "reasoning", "citations"],
      additionalProperties: false,
    },
    risk_classification: {
      type: "object",
      properties: {
        level: { type: "string", enum: ["prohibited", "high-risk", "limited-risk", "minimal-risk", "uncertain"] },
        annex_iii_categories: { type: "array", items: { type: "string" } },
        reasoning: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["level", "annex_iii_categories", "reasoning", "citations"],
      additionalProperties: false,
    },
    prohibited_practice: {
      type: "object",
      properties: {
        triggers: { type: "array", items: { type: "string" } },
        verdict: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["triggers", "verdict", "citations"],
      additionalProperties: false,
    },
    transparency_obligations: {
      type: "object",
      properties: {
        applicable: { type: "array", items: { type: "string" } },
        reasoning: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["applicable", "reasoning", "citations"],
      additionalProperties: false,
    },
    gpai_obligations: {
      type: "object",
      properties: {
        applicable: { type: "string", enum: ["yes", "no", "downstream-only", "uncertain"] },
        reasoning: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["applicable", "reasoning", "citations"],
      additionalProperties: false,
    },
    role: {
      type: "object",
      properties: {
        primary_role: { type: "string", enum: ["provider", "deployer", "both", "uncertain"] },
        reasoning: { type: "string" },
        citations: { type: "array", items: { type: "string" } },
      },
      required: ["primary_role", "reasoning", "citations"],
      additionalProperties: false,
    },
  },
  required: ["ai_system_definition", "risk_classification", "prohibited_practice", "transparency_obligations", "gpai_obligations", "role"],
  additionalProperties: false,
};

const critiqueSchema = {
  type: "object",
  properties: {
    weaknesses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          claim: { type: "string" },
          issue: { type: "string", enum: ["weak-evidence", "assumed-fact", "contradiction", "missing-citation"] },
          instruction: { type: "string" },
        },
        required: ["claim", "issue", "instruction"],
        additionalProperties: false,
      },
    },
    missing_information: { type: "array", items: { type: "string" } },
    follow_up_questions: { type: "array", items: { type: "string" } },
    overall_confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
  required: ["weaknesses", "missing_information", "follow_up_questions", "overall_confidence"],
  additionalProperties: false,
};

const triageSchema = {
  type: "object",
  properties: {
    needs_more_info: { type: "boolean", description: "True if at least one critical fact is missing/ambiguous enough that the pipeline should pause and let the user decide before running data analysis." },
    rationale: { type: "string", description: "1-3 sentence plain-language explanation of what's missing or unclear in the uploaded material." },
    plan: { type: "string", description: "Short ordered plan describing how the 6 subagents (intake → facts → retrieval → assessment → critique → report) will be routed for this case." },
    missing_information: {
      type: "array",
      description: "Concrete facts missing from the uploaded material that would materially change the assessment. Empty if nothing critical is missing.",
      items: {
        type: "object",
        properties: {
          item: { type: "string", description: "Short label of the missing fact (e.g. 'Affected persons', 'Sector / jurisdiction', 'Automation level')." },
          why_it_matters: { type: "string", description: "1 sentence explaining how it would change the risk classification or obligations." },
        },
        required: ["item", "why_it_matters"],
        additionalProperties: false,
      },
    },
    clarifying_questions: {
      type: "array",
      description: "If needs_more_info is true, 1-5 short, concrete questions to ask the user up-front. Empty otherwise.",
      items: { type: "string" },
    },
    suggested_actions: {
      type: "array",
      description: "2-4 action choices to offer the user. Always include at least one 'answer_questions' (if there are questions) and one 'proceed_anyway'. Add 'add_material' when the document is too thin, 'narrow_scope' when the case mixes multiple systems, or 'cancel' when the material is clearly out of scope.",
      items: {
        type: "object",
        properties: {
          id: { type: "string", description: "Short stable id, e.g. 'answer', 'proceed', 'add_material', 'narrow', 'cancel'." },
          label: { type: "string", description: "Button label (3-6 words)." },
          description: { type: "string", description: "1 sentence explaining what happens if the user picks this." },
          kind: { type: "string", enum: ["answer_questions", "proceed_anyway", "add_material", "narrow_scope", "cancel"] },
        },
        required: ["id", "label", "description", "kind"],
        additionalProperties: false,
      },
    },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
  required: ["needs_more_info", "rationale", "plan", "missing_information", "clarifying_questions", "suggested_actions", "confidence"],
  additionalProperties: false,
};

// ---------- Orchestrator ----------

function corpusToContext(chunks: CorpusChunk[]): string {
  return chunks
    .map((c) => `[${c.id}] (${c.source}) ${c.title} — ${c.citation}\n${c.text}`)
    .join("\n\n");
}

interface RunInput {
  document_text: string;
  doc_label?: string;
  // When the user has already answered the Boss agent's clarifying questions,
  // the client re-submits with these fields populated so triage is skipped.
  clarifications?: Array<{ question: string; answer: string }>;
  skip_triage?: boolean;
}

type AssessmentResult = {
  prohibited_practice: {
    triggers: string[];
    verdict: string;
    citations: string[];
  };
  risk_classification: {
    level: string;
    annex_iii_categories: string[];
    reasoning: string;
    citations: string[];
  };
  [k: string]: unknown;
};

type CritiqueResult = {
  weaknesses: Array<{ claim: string; issue: string; instruction: string }>;
  missing_information: string[];
  follow_up_questions: string[];
  overall_confidence: string;
};

type ReportSectionResult = {
  title: string;
  body_markdown: string;
  facts: string[];
  assumptions: string[];
  citations: string[];
  regulatory_references: string[];
  optional_sources: string[];
  system_reasoning: string[];
};

type ReportResult = {
  sections: ReportSectionResult[];
  executive_summary: string;
};

function normalizeAssessment(a: any): AssessmentResult {
  a = a ?? {};
  a.prohibited_practice = a.prohibited_practice ?? {};
  a.prohibited_practice.triggers = Array.isArray(a.prohibited_practice.triggers) ? a.prohibited_practice.triggers : [];
  a.prohibited_practice.citations = Array.isArray(a.prohibited_practice.citations) ? a.prohibited_practice.citations : [];
  a.prohibited_practice.verdict = typeof a.prohibited_practice.verdict === "string" ? a.prohibited_practice.verdict : "";
  a.risk_classification = a.risk_classification ?? {};
  a.risk_classification.level = typeof a.risk_classification.level === "string" ? a.risk_classification.level : "uncertain";
  a.risk_classification.annex_iii_categories = Array.isArray(a.risk_classification.annex_iii_categories) ? a.risk_classification.annex_iii_categories : [];
  a.risk_classification.reasoning = typeof a.risk_classification.reasoning === "string" ? a.risk_classification.reasoning : "";
  a.risk_classification.citations = Array.isArray(a.risk_classification.citations) ? a.risk_classification.citations : [];
  return a as AssessmentResult;
}

function enforceProhibitedPrecedence(
  assessment: AssessmentResult,
  facts: unknown,
  docText: string,
): string | null {
  const signals = `${docText}\n${JSON.stringify(facts)}`.toLowerCase();
  const hasLiveBiometricIdentification = /(facial recognition|face recognition|remote biometric|biometric identification|biometric recognition)/.test(signals)
    && /(real[- ]time|live footage|live video|approaching)/.test(signals);
  const hasPubliclyAccessibleMajorVenue = /(airport|terminal|train station|stadium|public transport|publicly accessible)/.test(signals);
  const hasSecurityScreeningContext = /(security personnel|security officer|persons? of interest|threat detection|weapon|grant access|approved individuals|vip|unauthori[sz]ed|non-permitted|intervene)/.test(signals);

  const inferredTriggers = new Set(assessment.prohibited_practice.triggers);
  if (hasLiveBiometricIdentification && hasPubliclyAccessibleMajorVenue && hasSecurityScreeningContext) {
    inferredTriggers.add("Art. 5(1)(h)");
  }

  if (inferredTriggers.size > assessment.prohibited_practice.triggers.length) {
    assessment.prohibited_practice.triggers = Array.from(inferredTriggers);
    assessment.prohibited_practice.citations = Array.from(new Set([
      ...assessment.prohibited_practice.citations,
      "EU AI Act, Article 5(1)(h)",
      "Commission Guidelines on prohibited AI practices (Feb 2025)",
    ]));
    assessment.prohibited_practice.verdict =
      "The use case describes live facial recognition / remote biometric identification in a publicly accessible airport to identify approved persons and flag non-permitted persons of interest for security intervention, so it must be treated as prohibited under Art. 5(1)(h).";
  }

  if (assessment.prohibited_practice.triggers.length > 0 && assessment.risk_classification.level !== "prohibited") {
    const original = assessment.risk_classification.level;
    assessment.risk_classification.level = "prohibited";
    assessment.risk_classification.citations = Array.from(new Set([
      ...assessment.risk_classification.citations,
      ...assessment.prohibited_practice.citations,
    ]));
    assessment.risk_classification.reasoning =
      `[Auto-corrected from '${original}': prohibited_practice.triggers is non-empty, and live facial recognition in a publicly accessible airport for security screening/persons-of-interest handling is treated as Art. 5-prohibited.] ${assessment.risk_classification.reasoning}`;
    return `Risk level auto-corrected from '${original}' to 'prohibited' because Art. 5 triggers were detected or inferred.`;
  }

  return null;
}

function enforceHighRiskSanity(
  assessment: AssessmentResult,
  facts: unknown,
  docText: string,
): string | null {
  if (assessment.risk_classification.level !== "high-risk") return null;
  if (assessment.prohibited_practice.triggers.length > 0) return null;

  const signals = `${docText}\n${JSON.stringify(facts)}`.toLowerCase();

  // Signals that DO justify Annex III high-risk — if any present, leave alone.
  const personDecisionSignals = /(recruit|hiring|candidate screening|cv (ranking|screening)|promot(ion|e)|terminat(ion|e)|firing|performance (review|evaluation|monitor)|employee monitor|workplace surveillance|task allocation|credit scor|creditworthiness|insurance pric|loan approval|benefit eligibilit|emergency (dispatch|triage)|law enforcement|policing|border control|migration|asylum|judicial|court|sentenc|critical infrastructure|grid control|water supply|education (grading|admission|scoring|exam)|biometric|facial recognition|emotion recognition)/;
  if (personDecisionSignals.test(signals)) return null;

  // Signals that this is ideation / business analysis / strategy tooling — not Annex III.
  const ideationSignals = /(business idea|ideation|brainstorm|innovation workshop|pitch|venture capital|vc (criteria|investor)|startup evaluation|market analysis|product strategy|r&d|feasibility|prioriti[sz]e ideas|business model|strategy tool|decision support for ideas)/;
  if (!ideationSignals.test(signals)) return null;

  const original = assessment.risk_classification.level;
  assessment.risk_classification.level = "minimal-risk";
  assessment.risk_classification.annex_iii_categories = [];
  assessment.risk_classification.reasoning =
    `[Auto-corrected from '${original}': no Art. 5 trigger fires and no Annex III category materially applies. The system supports evaluation of non-person subject matter (business ideas / strategy / R&D) and does not make or materially influence decisions about natural persons in an Annex III domain. Annex III(4) Employment requires the AI to make or influence decisions ABOUT workers (recruitment, task allocation, performance monitoring, termination); the mere fact that employees are the users does not trigger it.] ${assessment.risk_classification.reasoning}`;
  return `Risk level auto-corrected from '${original}' to 'minimal-risk' because no Annex III category materially applies (ideation / business-analysis tool, not a decision-about-persons system).`;
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function describeValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return value.map(describeValue).filter(Boolean).join(", ");
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const preferred = [
      "title",
      "category",
      "type",
      "role",
      "field",
      "citation",
      "reasoning",
      "source",
      "format",
      "label",
      "name",
      "verdict",
      "primary_role",
      "level",
      "claim",
      "issue",
      "instruction",
    ]
      .map((key) => asString(record[key]))
      .filter(Boolean);

    const geo = asArray(record.geographic_scope).map(describeValue).filter(Boolean);
    const parts = [...preferred, ...(geo.length ? [`geography: ${geo.join(", ")}`] : [])];
    if (parts.length) return parts.join(" — ");
    try {
      return JSON.stringify(record);
    } catch {
      return "";
    }
  }
  return "";
}

function uniqueStrings(values: unknown[]): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => describeValue(value))
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

function pickText(record: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const direct = asString(record[key]);
    if (direct) return direct;
    const described = describeValue(record[key]);
    if (described) return described;
  }
  return "";
}

function formatRiskLevel(level: string): string {
  switch (level) {
    case "prohibited":
      return "Prohibited";
    case "high-risk":
      return "High-risk";
    case "limited-risk":
      return "Limited-risk";
    case "minimal-risk":
      return "Minimal-risk";
    default:
      return "Uncertain";
  }
}

function buildNextSteps(level: string, transparencySignals: string[], gpaiApplicable: string): string[] {
  const steps: string[] = [];

  if (level === "prohibited") {
    steps.push("Do not place this use case on the market or put it into service in its current form.");
    steps.push("Escalate to legal and compliance owners to assess whether the workflow must be redesigned or abandoned.");
  } else if (level === "high-risk") {
    steps.push("Map the provider and deployer obligations that attach to a high-risk system before production use.");
    steps.push("Prepare risk management, documentation, logging, human oversight, and post-market monitoring evidence.");
  } else if (level === "limited-risk") {
    steps.push("Implement the required user-facing disclosures before deployment.");
    steps.push("Document where and how the notices are presented and retained.");
  } else {
    steps.push("Keep a written rationale for the current classification and revisit it when scope or deployment changes.");
  }

  if (transparencySignals.length) {
    steps.push("Add and test transparency notices for affected persons and AI-generated content where applicable.");
  }

  if (gpaiApplicable === "yes" || gpaiApplicable === "downstream-only") {
    steps.push("Confirm how GPAI-related upstream documentation and downstream integration duties are allocated contractually.");
  }

  return Array.from(new Set(steps));
}

function shouldRunAssessmentRevision(critique: CritiqueResult): boolean {
  return critique.overall_confidence === "low" && critique.weaknesses.length >= 2;
}

function composeReport(params: {
  intake: unknown;
  facts: unknown;
  assessment: AssessmentResult;
  critique: CritiqueResult;
  selected: CorpusChunk[];
  docLabel: string;
}): ReportResult {
  const intake = asObject(params.intake);
  const facts = asObject(params.facts);
  const assessment = asObject(params.assessment);
  const critique = params.critique;
  const aiSystemDefinition = asObject(assessment.ai_system_definition);
  const risk = asObject(assessment.risk_classification);
  const prohibited = asObject(assessment.prohibited_practice);
  const transparency = asObject(assessment.transparency_obligations);
  const gpai = asObject(assessment.gpai_obligations);
  const role = asObject(assessment.role);

  const selectedCitations = uniqueStrings(params.selected.map((chunk) => chunk.citation));
  const intakeSummary = pickText(intake, "summary") || `Assessment prepared from ${params.docLabel}.`;
  const detectedArtefacts = uniqueStrings(asArray(intake.detected_artefacts));

  const purpose = pickText(facts, "purpose", "ai_system_purpose") || intakeSummary;
  const intendedUsers = pickText(facts, "intended_users") || "Not clearly stated in the uploaded material.";
  const affectedPersons = pickText(facts, "affected_persons", "affected_parties") || "Not clearly stated in the uploaded material.";
  const sector = pickText(facts, "sector") || "Unclear";
  const inputData = pickText(facts, "input_data") || "Unclear";
  const outputs = pickText(facts, "outputs", "output_data") || "Unclear";
  const automationLevel = pickText(facts, "automation_level") || "Unclear";
  const humanOversight = pickText(facts, "human_oversight", "human_oversight_intervention") || "Not clearly stated.";
  const deploymentContext = pickText(facts, "deployment_context") || "Not clearly stated.";
  const impactOnPeople = pickText(facts, "impact_on_people") || "Not clearly stated.";
  const usesGpai = pickText(facts, "uses_gpai") || (pickText(facts, "llm_details", "primary_ai_technology") ? "yes" : "unclear");
  const generatesAiContent = pickText(facts, "generates_ai_content", "transparency_disclosure") || "unclear";
  const factUncertainties = uniqueStrings(asArray(facts.uncertainties));

  const aiVerdict = pickText(aiSystemDefinition, "is_ai_system") || (pickText(assessment, "ai_system_name") ? "yes" : "uncertain");
  const aiReasoning = pickText(aiSystemDefinition, "reasoning") || "The uploaded material describes a software system that uses AI techniques to produce outputs relevant to a regulated workflow.";
  const aiRefs = uniqueStrings([...asArray(aiSystemDefinition.citations), ...selectedCitations.slice(0, 2)]);

  const riskLevel = pickText(risk, "level") || "uncertain";
  const riskReasoning = pickText(risk, "reasoning") || "No detailed risk-classification reasoning was returned.";
  const annexCategories = uniqueStrings([
    ...asArray(risk.annex_iii_categories),
    ...asArray(assessment.annex_iii_categories),
  ]);
  const riskRefs = uniqueStrings([...asArray(risk.citations), ...selectedCitations]);

  const prohibitedTriggers = uniqueStrings(asArray(prohibited.triggers));
  const prohibitedVerdict = pickText(prohibited, "verdict", "reasoning") || (prohibitedTriggers.length ? "Potential Article 5 trigger identified." : "No Article 5 trigger was identified in the current assessment.");
  const prohibitedRefs = uniqueStrings([...asArray(prohibited.citations), ...selectedCitations]);

  const transparencyItems = uniqueStrings([
    ...asArray(transparency.applicable),
    ...asArray(transparency.triggers),
  ]);
  const transparencyReasoning = pickText(transparency, "reasoning") || "No specific transparency analysis was returned.";
  const transparencyRefs = uniqueStrings([...asArray(transparency.citations), ...selectedCitations]);

  const gpaiApplicable = pickText(gpai, "applicable") || usesGpai || "unclear";
  const gpaiReasoning = pickText(gpai, "reasoning") || "No separate GPAI analysis was returned.";
  const gpaiRefs = uniqueStrings([...asArray(gpai.citations), ...selectedCitations]);

  const roleValue = pickText(role, "primary_role") || "uncertain";
  const roleReasoning = pickText(role, "reasoning") || "The available material does not clearly allocate provider versus deployer responsibilities.";
  const roleRefs = uniqueStrings([...asArray(role.citations), ...selectedCitations]);

  const nextSteps = buildNextSteps(riskLevel, transparencyItems, gpaiApplicable);
  const governanceNotes = Array.from(new Set([
    "Keep a traceable record linking uploaded facts, retrieved regulatory material, and the final classification.",
    humanOversight !== "Not clearly stated." ? `Define and document how human oversight operates in practice: ${humanOversight}` : "Define and document concrete human oversight checkpoints before relying on the system output.",
    transparencyItems.length ? "Document the exact user-facing disclosures and content-labeling controls that will be shown in production." : "Check whether any user-facing disclosure duty arises if the workflow or outputs change.",
    riskLevel === "high-risk" || riskLevel === "prohibited" ? "Plan for stronger governance evidence on logging, accountability, monitoring, and documented control ownership." : "Monitor scope changes so the classification is revisited before deployment changes materially.",
    roleValue === "uncertain" ? "Clarify contractual and operational responsibility splits before rollout." : `Role allocation currently points to: ${roleValue}.`,
  ]));

  const missingLines = critique.missing_information.length
    ? critique.missing_information.map((item) => `- ${item}`).join("\n")
    : "- No additional missing-information items were surfaced by the critique step.";
  const followUpLines = critique.follow_up_questions.length
    ? critique.follow_up_questions.map((item) => `- ${item}`).join("\n")
    : "- No follow-up questions were generated.";
  const weaknessLines = critique.weaknesses.length
    ? critique.weaknesses.map((item) => `- ${item.claim} (${item.issue}): ${item.instruction}`).join("\n")
    : "- No material weaknesses were flagged in the critique step.";

  const sections: ReportSectionResult[] = [
    {
      title: "Use-case summary",
      body_markdown: [
        intakeSummary,
        detectedArtefacts.length ? `Notable artefacts mentioned: ${detectedArtefacts.join("; ")}.` : "No additional named artefacts were extracted confidently.",
      ].join("\n\n"),
      facts: uniqueStrings([intakeSummary, ...detectedArtefacts.map((item) => `Named artefact: ${item}`)]),
      assumptions: [],
      citations: [],
      regulatory_references: [],
      optional_sources: [],
      system_reasoning: [
        "Built this section directly from the intake output.",
        detectedArtefacts.length ? "Included only artefacts explicitly named during intake." : "Avoided inferring artefacts that were not confidently extracted.",
      ],
    },
    {
      title: "Extracted facts",
      body_markdown: [
        `Purpose: ${purpose}`,
        `Intended users: ${intendedUsers}`,
        `Affected persons: ${affectedPersons}`,
        `Sector: ${sector}`,
        `Input data: ${inputData}`,
        `Outputs: ${outputs}`,
        `Automation level: ${automationLevel}`,
        `Human oversight: ${humanOversight}`,
        `Deployment context: ${deploymentContext}`,
        `Possible impact on people: ${impactOnPeople}`,
        `Uses GPAI: ${usesGpai}`,
        `AI-generated content involved: ${generatesAiContent}`,
        factUncertainties.length ? `Uncertainties: ${factUncertainties.join("; ")}` : "No explicit extraction uncertainties were returned.",
      ].join("\n"),
      facts: uniqueStrings([
        `Purpose: ${purpose}`,
        `Intended users: ${intendedUsers}`,
        `Affected persons: ${affectedPersons}`,
        `Sector: ${sector}`,
        `Input data: ${inputData}`,
        `Outputs: ${outputs}`,
        `Automation level: ${automationLevel}`,
        `Human oversight: ${humanOversight}`,
        `Deployment context: ${deploymentContext}`,
        `Possible impact on people: ${impactOnPeople}`,
        `Uses GPAI: ${usesGpai}`,
        `AI-generated content involved: ${generatesAiContent}`,
      ]),
      assumptions: [],
      citations: [],
      regulatory_references: [],
      optional_sources: [],
      system_reasoning: [
        "Converted the structured fact output into a readable narrative.",
        factUncertainties.length ? "Preserved the extractor's uncertainties instead of filling gaps with guesses." : "No explicit fact-extraction uncertainty list was provided.",
      ],
    },
    {
      title: "AI system definition assessment",
      body_markdown: [`Preliminary conclusion: ${aiVerdict}.`, aiReasoning].join("\n\n"),
      facts: uniqueStrings([
        `Purpose: ${purpose}`,
        `Outputs: ${outputs}`,
        pickText(facts, "primary_ai_technology", "llm_details") && `AI technique: ${pickText(facts, "primary_ai_technology", "llm_details")}`,
      ]),
      assumptions: aiVerdict === "uncertain" ? ["The available material does not fully resolve whether the workflow meets the statutory AI-system definition."] : [],
      citations: aiRefs,
      regulatory_references: aiRefs,
      optional_sources: [],
      system_reasoning: [
        "Used the canonical assessment output as the primary source for the definition result.",
        "Attached only the regulatory references surfaced for the definition analysis.",
      ],
    },
    {
      title: "Risk classification",
      body_markdown: [
        `Final level: ${formatRiskLevel(riskLevel)}.`,
        riskReasoning,
        annexCategories.length ? `Annex III categories considered: ${annexCategories.join("; ")}` : "No Annex III category was retained in the final structured output.",
      ].join("\n\n"),
      facts: uniqueStrings([
        `Purpose: ${purpose}`,
        `Affected persons: ${affectedPersons}`,
        `Automation level: ${automationLevel}`,
      ]),
      assumptions: riskLevel === "uncertain" ? ["The available facts were not sufficient to settle the final risk class confidently."] : [],
      citations: riskRefs,
      regulatory_references: riskRefs,
      optional_sources: [],
      system_reasoning: [
        "Used the final assessment object as the canonical source of truth for the classification.",
        annexCategories.length ? "Included the Annex III categories that remained attached to the final classification." : "Did not invent Annex III categories beyond those present in the assessment output.",
      ],
    },
    {
      title: "Prohibited practice screen",
      body_markdown: [
        prohibitedTriggers.length ? `Article 5 triggers identified: ${prohibitedTriggers.join(", ")}.` : "No Article 5 trigger was identified in the final assessment.",
        prohibitedVerdict,
      ].join("\n\n"),
      facts: uniqueStrings([
        `Purpose: ${purpose}`,
        `Affected persons: ${affectedPersons}`,
      ]),
      assumptions: prohibitedTriggers.length ? [] : ["The current screening result assumes no additional prohibited-practice facts exist beyond the uploaded material."],
      citations: prohibitedRefs,
      regulatory_references: prohibitedRefs,
      optional_sources: [],
      system_reasoning: [
        "Read the prohibited-practice verdict and triggers from the finalized assessment object.",
        prohibitedTriggers.length ? "Preserved the specific Article 5 triggers instead of paraphrasing them away." : "Recorded the absence of explicit triggers rather than inferring new ones at report time.",
      ],
    },
    {
      title: "Transparency & GPAI obligations",
      body_markdown: [
        transparencyItems.length ? `Transparency obligations flagged: ${transparencyItems.join("; ")}.` : "No specific transparency trigger list was returned.",
        transparencyReasoning,
        `GPAI applicability: ${gpaiApplicable}.`,
        gpaiReasoning,
      ].join("\n\n"),
      facts: uniqueStrings([
        `Uses GPAI: ${usesGpai}`,
        `AI-generated content involved: ${generatesAiContent}`,
      ]),
      assumptions: gpaiApplicable === "unclear" ? ["The uploaded material does not clearly allocate upstream GPAI obligations."] : [],
      citations: uniqueStrings([...transparencyRefs, ...gpaiRefs]),
      regulatory_references: uniqueStrings([...transparencyRefs, ...gpaiRefs]),
      optional_sources: [],
      system_reasoning: [
        "Combined the transparency and GPAI branches so the user sees the disclosure and model-sourcing implications together.",
        transparencyItems.length ? "Carried forward the specific transparency triggers returned by the assessment." : "Kept the section conservative when the assessment did not return explicit transparency triggers.",
      ],
    },
    {
      title: "Role determination and next steps",
      body_markdown: [
        `Primary role: ${roleValue}.`,
        roleReasoning,
        "Next steps:",
        ...buildNextSteps(riskLevel, transparencyItems, gpaiApplicable).map((step) => `- ${step}`),
      ].join("\n\n").replace("\n\n- ", "\n- "),
      facts: uniqueStrings([
        `Deployment context: ${deploymentContext}`,
        `Human oversight: ${humanOversight}`,
      ]),
      assumptions: roleValue === "uncertain" ? ["The legal role split cannot be finalized from the uploaded material alone."] : [],
      citations: roleRefs,
      regulatory_references: roleRefs,
      optional_sources: [],
      system_reasoning: [
        "Used the role analysis from the assessment as the anchor for responsibility allocation.",
        "Derived next steps deterministically from the final classification and disclosed obligations.",
      ],
    },
    {
      title: "Governance observations",
      body_markdown: governanceNotes.map((note) => `- ${note}`).join("\n"),
      facts: uniqueStrings([
        `Automation level: ${automationLevel}`,
        `Human oversight: ${humanOversight}`,
        `Deployment context: ${deploymentContext}`,
      ]),
      assumptions: [],
      citations: uniqueStrings([...riskRefs, ...transparencyRefs, ...roleRefs]),
      regulatory_references: uniqueStrings([...riskRefs, ...transparencyRefs, ...roleRefs]),
      optional_sources: [],
      system_reasoning: [
        "Translated the final classification into practical governance checkpoints.",
        "Focused on evidence, oversight, transparency, monitoring, and accountability because those are the controls most often needed next.",
      ],
    },
    {
      title: "Missing information & follow-up questions",
      body_markdown: [
        `Critique confidence: ${critique.overall_confidence}.`,
        "Missing information:",
        missingLines,
        "Follow-up questions:",
        followUpLines,
        "Weaknesses to revisit:",
        weaknessLines,
      ].join("\n\n").replace("\n\n- ", "\n- "),
      facts: [],
      assumptions: uniqueStrings([
        critique.missing_information.length ? "The classification may shift if the missing factual inputs change the deployment context or affected-person impact." : "No additional missing-information assumptions were flagged.",
      ]),
      citations: selectedCitations,
      regulatory_references: selectedCitations,
      optional_sources: [],
      system_reasoning: [
        "Used the critique output directly rather than reinterpreting it.",
        "Separated open questions from weaknesses so the user can turn them into a follow-up checklist.",
      ],
    },
  ];

  const summaryBits = [
    `Final classification: ${formatRiskLevel(riskLevel)}.`,
    riskReasoning,
    transparencyItems.length ? `Transparency points flagged: ${transparencyItems.join("; ")}.` : "No explicit transparency trigger list was returned.",
    nextSteps[0] ?? "Review the report and validate any remaining factual gaps before relying on it.",
  ].filter(Boolean);

  const executiveSummary = `${summaryBits.join(" ")} This output is informational and is not legal advice.`;

  return { sections, executive_summary: executiveSummary };
}

export const Route = createFileRoute("/api/run-assessment")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as RunInput;
        let docText = (body.document_text ?? "").slice(0, 24000);
        const docLabel = body.doc_label ?? "uploaded-use-case-material";
        const clarifications = Array.isArray(body.clarifications) ? body.clarifications : [];
        const skipTriage = body.skip_triage === true || clarifications.length > 0;

        if (!docText.trim()) {
          return new Response(JSON.stringify({ error: "document_text required" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        // Fold any prior clarifying Q&A into the working document so every downstream
        // agent sees the user's answers as first-class facts.
        if (clarifications.length) {
          const qa = clarifications
            .map((c, i) => `Q${i + 1}: ${c.question}\nA${i + 1}: ${c.answer}`)
            .join("\n\n");
          docText = `${docText}\n\n===== CLARIFICATIONS PROVIDED BY USER =====\n${qa}`;
        }

        const stream = new ReadableStream({
          async start(controller) {
            const enc = new TextEncoder();
            let streamClosed = false;
            const closeStream = () => {
              if (streamClosed) return;
              streamClosed = true;
              controller.close();
            };
            const send = (event: string, data: unknown) => {
              if (streamClosed) return false;
              try {
                controller.enqueue(enc.encode(JSON.stringify({ event, data }) + "\n"));
                return true;
              } catch {
                streamClosed = true;
                return false;
              }
            };

            try {
              // 0. Boss / orchestrator — triage the case and decide whether to ask
              //    clarifying questions before spending tokens on the 6 subagents.
              if (!skipTriage) {
                send("agent_start", { agent: "boss" });
                const triage = await callJSON<{
                  needs_more_info: boolean;
                  rationale: string;
                  plan: string;
                  missing_information: Array<{ item: string; why_it_matters: string }>;
                  clarifying_questions: string[];
                  suggested_actions: Array<{ id: string; label: string; description: string; kind: string }>;
                  confidence: string;
                }>(
                  [
                    {
                      role: "system",
                      content:
                        "You are the Boss Orchestrator for an EU AI Act assessment pipeline. Six specialist subagents (Intake → Fact Extraction → Regulatory Retrieval → Assessment → Critique → Report) will run after you. Your job BEFORE any analysis: (1) read the uploaded material and identify any CRITICAL facts that are missing or ambiguous enough to change the risk classification or obligations; (2) list those gaps in missing_information with a short 'why_it_matters' for each; (3) write 1–5 short, concrete clarifying_questions targeting only those gaps (skip nitpicks); (4) propose 2–4 suggested_actions so the user can choose how to proceed instead of being forced into a Q&A. Critical facts to look for: purpose, intended users, affected persons, sector/jurisdiction, deployment context, automation level / human oversight, input data, outputs, GPAI usage, whether outputs are AI-generated content shown to people. Action choices to consider: 'answer_questions' (user fills in the gaps), 'proceed_anyway' (run pipeline with assumptions, flagging uncertainty), 'add_material' (user uploads more docs), 'narrow_scope' (the upload mixes multiple systems and the user picks one), 'cancel' (out of scope). Always include 'proceed_anyway'. If material is already sufficient, set needs_more_info=false, leave missing_information/clarifying_questions empty, and return a single 'proceed_anyway' action. Always produce a short routing plan for how the 6 subagents will handle this case.",
                    },
                    {
                      role: "user",
                      content: `Source label: ${docLabel}\n\nUploaded material:\n${docText}`,
                    },
                  ],
                  "triage_result",
                  triageSchema,
                  { preferSmall: true, maxTokens: 2000, timeoutMs: 45_000 },
                );
                send("agent_done", { agent: "boss", result: triage });

                if (triage.needs_more_info) {
                  // Pause the pipeline. The client will let the user pick an action.
                  send("boss_questions", {
                    questions: Array.isArray(triage.clarifying_questions) ? triage.clarifying_questions : [],
                    missing_information: Array.isArray(triage.missing_information) ? triage.missing_information : [],
                    suggested_actions: Array.isArray(triage.suggested_actions) ? triage.suggested_actions : [],
                    rationale: triage.rationale,
                    plan: triage.plan,
                  });
                  send("complete", { ok: true, paused: true });
                  closeStream();
                  return;
                }
              } else {
                // Re-run after the user answered. Surface a brief boss note so the UI shows it ran.
                send("agent_start", { agent: "boss" });
                send("agent_done", {
                  agent: "boss",
                  result: {
                    needs_more_info: false,
                    rationale: clarifications.length
                      ? `Resuming after ${clarifications.length} clarifying answer(s) from the user.`
                      : "Triage skipped — proceeding directly to the 6-agent pipeline.",
                    plan: "Intake → Fact Extraction → Regulatory Retrieval → Assessment → Critique → Report.",
                    clarifying_questions: [],
                    confidence: "medium",
                  },
                });
              }

              // 1. Intake
              send("agent_start", { agent: "intake" });
              const intake = await callJSON<{ doc_type: string; summary: string; detected_artefacts: string[] }>(
                [
                  { role: "system", content: "You are the Document Intake Agent. Classify the uploaded material's type and summarise it. The source label is 'uploaded-use-case-material' (separate namespace from the regulatory corpus)." },
                  { role: "user", content: `Source label: ${docLabel}\n\n---\n${docText}` },
                ],
                "intake_result",
                intakeSchema,
              );
              send("agent_done", { agent: "intake", result: intake });

              // 2. Fact extraction
              send("agent_start", { agent: "facts" });
              const facts = await callJSON(
                [
                  { role: "system", content: "You are the Fact Extraction Agent. Extract structured facts about the AI use case. When a field is ambiguous, contradicted, or missing, add it to uncertainties rather than guessing. Use 'unclear' for enum fields when there is no evidence." },
                  { role: "user", content: `Intake summary: ${intake.summary}\n\nDocument:\n${docText}` },
                ],
                "facts_result",
                factSchema,
              );
              send("agent_done", { agent: "facts", result: facts });

              // 3. Retrieval
              send("agent_start", { agent: "retrieval" });
              const corpusIndex = REGULATORY_CORPUS.map((c) => `- ${c.id}: ${c.title} (${c.source}) — tags: ${c.tags.join(", ")}`).join("\n");
              const retrieval = await callJSON<{ selected_chunk_ids: string[]; rationale: string }>(
                [
                  { role: "system", content: "You are the Regulatory Retrieval Agent. Choose the corpus chunks relevant to assessing this case under the EU AI Act. Prefer the smallest sufficient set. Return only ids from the provided index." },
                  { role: "user", content: `Facts:\n${JSON.stringify(facts, null, 2)}\n\nAvailable corpus chunks:\n${corpusIndex}` },
                ],
                "retrieval_result",
                retrievalSchema,
              );
              const selectedIds = Array.isArray(retrieval?.selected_chunk_ids) ? retrieval.selected_chunk_ids : [];
              retrieval.selected_chunk_ids = selectedIds;
              const selected = REGULATORY_CORPUS.filter((c) => selectedIds.includes(c.id));
              const corpusContext = corpusToContext(selected.length ? selected : REGULATORY_CORPUS.slice(0, 6));
              send("agent_done", { agent: "retrieval", result: { ...retrieval, chunks: selected.map((c) => ({ id: c.id, title: c.title, citation: c.citation, source: c.source })) } });

              // 4. Assessment
              send("agent_start", { agent: "assessment" });
              const assessmentPrompt = (extraInstructions: string) => [
                { role: "system" as Role, content: "You are the Assessment Agent. Produce a preliminary EU AI Act assessment. Every claim must cite an article or guideline by name from the provided corpus context. If evidence is weak, say so in the reasoning field rather than overclaiming.\n\nCLASSIFICATION PRECEDENCE (apply IN ORDER, stop at first match):\n1. Art. 5 prohibited practices — if ANY Art. 5(1)(a)–(h) trigger plausibly fires, set risk_classification.level = 'prohibited' AND populate prohibited_practice.triggers with the specific letter(s). Do not downgrade to high-risk just because Annex III also matches; Art. 5 takes precedence.\n2. Art. 6 + Annex III high-risk — only if no Art. 5 trigger applies.\n3. Art. 50 limited-risk transparency obligations.\n4. Otherwise minimal-risk.\n\nBIOMETRICS CHECKLIST (run before deciding): does the system involve (e) untargeted scraping of facial images to build/expand a database? (f) inference of emotions/affect of employees or students in workplaces or educational settings (any deployer, not only law enforcement)? (g) biometric categorisation of individuals on sensitive attributes (race, political opinions, union membership, religion, sex life, sexual orientation)? (h) real-time remote biometric identification in publicly accessible spaces for law-enforcement purposes (including private operators acting on behalf of law enforcement)? Workplace/airport facial recognition that identifies employees and visitors must be screened against (e), (f), (g) and (h) before defaulting to Annex III. Fill prohibited_practice.triggers FIRST, then derive risk_classification.level from it.\n\nANNEX III SCOPING — DO NOT OVER-CLASSIFY (apply before settling on 'high-risk'):\n• Annex III categories apply only when the AI's OUTPUT MATERIALLY AFFECTS A NATURAL PERSON in the listed domain. The mere fact that employees use the tool, or that a company deploys it internally, does NOT make it Annex III.\n• Annex III(4) Employment covers AI that makes or materially influences decisions ABOUT WORKERS (recruitment screening, CV ranking, task allocation among workers, promotion/termination, performance evaluation of individuals, behavioural monitoring). It does NOT cover productivity, ideation, brainstorming, business-analysis, strategy, R&D, market analysis, or pitch/idea evaluation tools that employees USE to evaluate non-person subject matter (business ideas, products, markets, investments, code, documents).\n• Annex III(5) essential services, (6) law enforcement, (7) migration, (8) justice each require deployment in that specific institutional context and material effect on a natural person's rights or access.\n• If the only Annex III hook is 'the users are employees' or 'a business uses it internally', classify as MINIMAL-RISK (and add Art. 50 only if it directly interacts with persons or generates AI content). When in doubt about whether the AI materially affects a natural person, prefer minimal-risk with an explicit uncertainty note rather than defaulting to high-risk. Leave annex_iii_categories empty when no Annex III category truly applies." },
                { role: "user" as Role, content: `Facts:\n${JSON.stringify(facts, null, 2)}\n\nRegulatory context:\n${corpusContext}${extraInstructions ? "\n\nRevision instructions:\n" + extraInstructions : ""}` },
              ];
              let assessment = normalizeAssessment(await callJSON<AssessmentResult>(assessmentPrompt(""), "assessment_result", assessmentSchema, { maxTokens: 3500, timeoutMs: 90_000 }));
              const assessmentNote = enforceProhibitedPrecedence(assessment, facts, docText);
              if (assessmentNote) {
                send("agent_note", { agent: "assessment", note: assessmentNote });
              }
              const sanityNote = enforceHighRiskSanity(assessment, facts, docText);
              if (sanityNote) {
                send("agent_note", { agent: "assessment", note: sanityNote });
              }
              send("agent_done", { agent: "assessment", result: assessment });

              // 5. Critique
              send("agent_start", { agent: "critique" });
              let critique = {
                weaknesses: [] as Array<{ claim: string; issue: string; instruction: string }>,
                missing_information: [] as string[],
                follow_up_questions: [] as string[],
                overall_confidence: "medium",
              };
              try {
                const critiqueRaw = await callJSON<{ weaknesses?: Array<{ claim: string; issue: string; instruction: string }>; missing_information?: string[]; follow_up_questions?: string[]; overall_confidence?: string }>(
                  [
                    { role: "system", content: "You are the Critique Agent. Review only the most material claims in the assessment. Keep the output compact. Flag weaknesses only when they would materially change the final EU AI Act classification or obligations. If the current assessment is reasonably supported, return few or no weaknesses." },
                    { role: "user", content: `Facts:\n${JSON.stringify(facts, null, 2)}\n\nAssessment:\n${JSON.stringify(assessment, null, 2)}` },
                  ],
                  "critique_result",
                  critiqueSchema,
                  { maxTokens: 1800, timeoutMs: 30_000, preferSmall: true },
                );
                critique = {
                  weaknesses: Array.isArray(critiqueRaw?.weaknesses) ? critiqueRaw.weaknesses : [],
                  missing_information: Array.isArray(critiqueRaw?.missing_information) ? critiqueRaw.missing_information : [],
                  follow_up_questions: Array.isArray(critiqueRaw?.follow_up_questions) ? critiqueRaw.follow_up_questions : [],
                  overall_confidence: typeof critiqueRaw?.overall_confidence === "string" ? critiqueRaw.overall_confidence : "medium",
                };
              } catch (critiqueErr) {
                const critiqueMessage = critiqueErr instanceof Error ? critiqueErr.message : "Critique pass failed";
                send("agent_note", {
                  agent: "critique",
                  note: `Critique shortened/ skipped: ${critiqueMessage}. Continuing with the current assessment result.`,
                });
              }
              send("agent_done", { agent: "critique", result: critique });

              // Optional revision pass if critique flagged strong weaknesses.
              // Keep this bounded so a slow second assessment loop never stalls the whole pipeline.
              if (shouldRunAssessmentRevision(critique)) {
                send("agent_start", { agent: "assessment_revision" });
                try {
                  const revisionWeaknesses = critique.weaknesses.slice(0, 3);
                  const instructions = revisionWeaknesses
                    .map((w, i) => `${i + 1}. (${w.issue}) ${w.claim}\n   → ${w.instruction}`)
                    .join("\n");
                  assessment = normalizeAssessment(
                    await callJSON<AssessmentResult>(
                      assessmentPrompt(`Revise only the weak parts identified below. Preserve already well-supported conclusions. If the critique cannot be resolved from the existing facts and corpus, keep the original conclusion but explicitly qualify the uncertainty.\n\n${instructions}`),
                      "assessment_result",
                      assessmentSchema,
                      { maxTokens: 2600, timeoutMs: 45_000, preferSmall: true },
                    ),
                  );
                  const revisionNote = enforceProhibitedPrecedence(assessment, facts, docText);
                  if (revisionNote) {
                    send("agent_note", { agent: "assessment_revision", note: revisionNote });
                  }
                  const revisionSanityNote = enforceHighRiskSanity(assessment, facts, docText);
                  if (revisionSanityNote) {
                    send("agent_note", { agent: "assessment_revision", note: revisionSanityNote });
                  }
                } catch (revisionErr) {
                  const revisionMessage = revisionErr instanceof Error ? revisionErr.message : "Revision pass failed";
                  send("agent_note", {
                    agent: "assessment_revision",
                    note: `Revision skipped: ${revisionMessage}. Continuing with the first assessment result.`,
                  });
                }
                send("agent_done", { agent: "assessment_revision", result: assessment });
              } else if (critique.weaknesses.length >= 2) {
                send("agent_note", {
                  agent: "assessment",
                  note: `Revision skipped: critique confidence was '${critique.overall_confidence}', so the pipeline is continuing with the first assessment result.`,
                });
              }

              // 6. Report
              send("agent_start", { agent: "report" });
              const finalLevel = assessment.risk_classification.level;
              const finalTriggers = assessment.prohibited_practice.triggers;
              const isProhibited = finalLevel === "prohibited" || finalTriggers.length > 0;
              // Ensure the assessment object itself is locked before composing the report.
              if (isProhibited && assessment.risk_classification.level !== "prohibited") {
                assessment.risk_classification.level = "prohibited";
              }
              let report = composeReport({
                intake,
                facts,
                assessment,
                critique,
                selected,
                docLabel,
              });

              // Deterministic post-processing: if prohibited, force report sections to agree.
              if (isProhibited) {
                const triggersStr = finalTriggers.join(", ") || "Art. 5";
                const verdict = assessment.prohibited_practice.verdict;
                const reasoning = assessment.risk_classification.reasoning;
                const prohibitedBanner = `**Final classification: PROHIBITED** under EU AI Act Article 5 (triggers: ${triggersStr}). Art. 5 is terminal — the system cannot be placed on the market or put into service in the EU. Annex III / high-risk is superseded and does not apply as the final label.`;

                for (const s of report.sections) {
                  const t = s.title.toLowerCase();
                  if (t.includes("risk classification")) {
                    s.body_markdown = `${prohibitedBanner}\n\n${reasoning}\n\n${s.body_markdown}`;
                  } else if (t.includes("prohibited")) {
                    s.body_markdown = `${prohibitedBanner}\n\n${verdict}\n\n${s.body_markdown}`;
                  } else {
                    s.body_markdown = s.body_markdown.replace(/\b(classified|categori[sz]ed|treated|considered)\s+as\s+high[- ]risk\b/gi, "classified as prohibited (Art. 5)");
                  }
                }

                const summaryLead = `Final classification: PROHIBITED under EU AI Act Art. 5 (${triggersStr}). `;
                if (!/prohibited/i.test(report.executive_summary.slice(0, 120))) {
                  report.executive_summary = summaryLead + report.executive_summary;
                }
                report.executive_summary = report.executive_summary.replace(/\b(classified|categori[sz]ed|treated|considered)\s+as\s+high[- ]risk\b/gi, "classified as prohibited (Art. 5)");

                send("agent_note", { agent: "report", note: `Report locked to 'prohibited' (Art. 5 terminal classification).` });
              }

              send("agent_done", { agent: "report", result: report });

              send("complete", { ok: true });
            } catch (err) {
              const message = err instanceof Error ? err.message : "Unknown error";
              console.error("[assessment] error:", message);
              send("error", { message });
            } finally {
              closeStream();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "application/x-ndjson",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
