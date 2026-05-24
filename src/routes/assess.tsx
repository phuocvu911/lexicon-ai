import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Download, Loader2, MessageCircle, Play, Send, Sparkles, XCircle } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { AGENTS, type AgentId } from "@/lib/agents-meta";

export const Route = createFileRoute("/assess")({
  head: () => ({
    meta: [
      { title: "Run an EU AI Act assessment — Lexicon" },
      {
        name: "description",
        content:
          "Paste a use-case document and run the Lexicon multi-agent pipeline to get a preliminary EU AI Act compliance assessment.",
      },
      { property: "og:title", content: "Run an EU AI Act assessment — Lexicon" },
      {
        property: "og:description",
        content: "Six agents, one citation-grounded preliminary AI Act assessment.",
      },
    ],
  }),
  component: AssessPage,
});

type AgentStatus = "idle" | "running" | "done" | "error";

interface AgentState {
  status: AgentStatus;
  result?: unknown;
}

interface ReportSection {
  title: string;
  body_markdown: string;
  facts: string[];
  assumptions: string[];
  citations: string[];
  regulatory_references?: string[];
  optional_sources?: string[];
  system_reasoning?: string[];
}

interface ReportResult {
  sections: ReportSection[];
  executive_summary: string;
}

const SAMPLE = `Our company is building a CV screening assistant for our HR team in Finland.
The system ingests candidate CVs (PDF) submitted to job postings, extracts skills and
experience using an LLM (GPT-4 class via API), and ranks candidates against the job
description. A human recruiter reviews the top-ranked candidates before any interview
invitation is sent. The model output includes a 1–5 fit score and a short justification.
We do not currently mark AI-generated text in candidate-facing communications.
Affected persons: job applicants in Finland and the EU. Sector: employment.`;

function AssessPage() {
  const [docText, setDocText] = useState("");
  const [docLabel, setDocLabel] = useState("uploaded-use-case-material");
  const [files, setFiles] = useState<{ name: string; chars: number }[]>([]);
  const [parsing, setParsing] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<Record<string, AgentState>>(() =>
    Object.fromEntries(AGENTS.map((a) => [a.id, { status: "idle" as AgentStatus }])),
  );
  const [report, setReport] = useState<ReportResult | null>(null);
  const [activeLog, setActiveLog] = useState<string[]>([]);
  const [session, setSession] = useState<Record<string, unknown>>({});
  const [bossPause, setBossPause] = useState<{
    questions: string[];
    rationale: string;
    plan: string;
    missing_information: Array<{ item: string; why_it_matters: string }>;
    suggested_actions: Array<{ id: string; label: string; description: string; kind: string }>;
  } | null>(null);
  const [bossAnswers, setBossAnswers] = useState<string[]>([]);
  const [showAnswerForm, setShowAnswerForm] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const extractPdfText = async (file: File): Promise<string> => {
    const pdfjs: any = await import(/* @vite-ignore */ "pdfjs-dist/build/pdf.mjs" as any);
    const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const buf = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const items: any[] = Array.isArray(content.items) ? content.items : [];
      const txt = items.map((it) => (it && typeof it.str === "string" ? it.str : "")).join(" ");
      pages.push(txt);
    }
    return pages.join("\n\n");
  };

  const onFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setParsing(true);
    setError(null);
    try {
      const parts: string[] = [];
      const meta: { name: string; chars: number }[] = [];
      for (const f of Array.from(fileList)) {
        let text = "";
        if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
          text = await extractPdfText(f);
        } else {
          text = await f.text();
        }
        parts.push(`===== FILE: ${f.name} =====\n${text}`);
        meta.push({ name: f.name, chars: text.length });
      }
      const combined = parts.join("\n\n");
      setDocText((prev) => (prev ? prev + "\n\n" + combined : combined));
      setFiles((prev) => {
        const next = [...prev, ...meta];
        setDocLabel(next.length === 1 ? next[0].name : `${next.length} files`);
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? `Failed to parse file: ${e.message}` : "Failed to parse file");
    } finally {
      setParsing(false);
    }
  };

  const clearFiles = () => {
    setFiles([]);
    setDocText("");
    setDocLabel("uploaded-use-case-material");
  };

  const runAssessment = async (opts?: { clarifications?: { question: string; answer: string }[]; resume?: boolean }) => {
    if (!docText.trim()) return;
    setRunning(true);
    setError(null);
    const isResume = opts?.resume === true || !!opts?.clarifications?.length;
    if (!isResume) {
      setReport(null);
      setActiveLog([]);
      setSession({});
      setBossPause(null);
      setBossAnswers([]);
      setShowAnswerForm(false);
      setAgents(Object.fromEntries(AGENTS.map((a) => [a.id, { status: "idle" as AgentStatus }])));
    } else {
      setBossPause(null);
      setShowAnswerForm(false);
      setActiveLog((l) => [...l, `▶ Resuming pipeline${opts?.clarifications?.length ? " with clarifications" : " with assumptions"}…`]);
    }

    try {
      const res = await fetch("/api/run-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_text: docText,
          doc_label: docLabel,
          clarifications: opts?.clarifications ?? [],
          skip_triage: isResume,
        }),
      });
      if (!res.ok || !res.body) throw new Error(`Request failed: ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line) continue;
          try {
            const msg = JSON.parse(line) as { event: string; data: any };
            handleEvent(msg.event, msg.data);
          } catch {
            /* ignore partial */
          }
        }
      }
      const finalLine = buf.trim();
      if (finalLine) {
        try {
          const msg = JSON.parse(finalLine) as { event: string; data: any };
          handleEvent(msg.event, msg.data);
        } catch {
          /* ignore trailing partial */
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setRunning(false);
    }
  };

  const handleEvent = (event: string, data: any) => {
    if (event === "agent_start") {
      const id = (data.agent.startsWith("assessment") ? "assessment" : data.agent) as AgentId;
      setAgents((s) => ({ ...s, [id]: { ...s[id], status: "running" } }));
      setActiveLog((l) => [...l, `→ ${labelFor(data.agent)} started`]);
    } else if (event === "agent_done") {
      const rawAgent = data.agent as string;
      const id = (rawAgent.startsWith("assessment") ? "assessment" : rawAgent) as AgentId;
      setAgents((s) => ({ ...s, [id]: { status: "done", result: data.result } }));
      setActiveLog((l) => [...l, `✓ ${labelFor(rawAgent)} complete`]);
      setSession((s) => ({ ...s, [rawAgent === "assessment_revision" ? "assessment" : rawAgent]: data.result }));
      if (rawAgent === "report") setReport(data.result as ReportResult);
    } else if (event === "boss_questions") {
      const qs: string[] = Array.isArray(data?.questions) ? data.questions : [];
      const missing = Array.isArray(data?.missing_information) ? data.missing_information : [];
      const actions = Array.isArray(data?.suggested_actions) ? data.suggested_actions : [];
      setBossPause({
        questions: qs,
        rationale: data?.rationale ?? "",
        plan: data?.plan ?? "",
        missing_information: missing,
        suggested_actions: actions,
      });
      setBossAnswers(qs.map(() => ""));
      setShowAnswerForm(false);
      setActiveLog((l) => [...l, `⏸ Boss paused: ${missing.length} gap(s), ${actions.length} action(s)`]);
    } else if (event === "error") {
      setError(data.message ?? "Pipeline error");
      setActiveLog((l) => [...l, `✗ Error: ${data.message}`]);
    } else if (event === "agent_note") {
      setActiveLog((l) => [...l, `• ${labelFor(data.agent)}: ${data.note}`]);
    } else if (event === "complete") {
      setActiveLog((l) => [...l, data?.paused ? `Paused for user input.` : `All agents complete.`]);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    const md = renderReportMarkdown(report);
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `eu-ai-act-assessment-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to overview
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* LEFT — input & report */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold tracking-tight">Use-case material</h1>
                <button
                  onClick={() => {
                    setDocText(SAMPLE);
                    setDocLabel("sample-cv-screening-fi.txt");
                  }}
                  className="text-xs text-primary transition hover:underline"
                >
                  Load sample
                </button>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste a description, or upload one or more PDF / TXT / MD files. Multi-file uploads
                are concatenated and tagged per source.
              </p>
              <textarea
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
                placeholder="Describe the AI system: purpose, intended users, affected persons, inputs, outputs, automation level, human oversight, GPAI usage..."
                className="mt-4 h-56 w-full resize-y rounded-lg border border-input bg-background/60 p-4 font-mono text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                disabled={running}
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">
                  <input
                    type="file"
                    multiple
                    accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      onFiles(e.target.files);
                      e.target.value = "";
                    }}
                    disabled={running || parsing}
                  />
                  <span className="rounded-md border border-border bg-surface-2 px-3 py-1.5 text-xs">
                    {parsing ? "Parsing…" : "Add files (PDF, TXT, MD)"}
                  </span>
                  <span className="font-mono text-xs">{docLabel}</span>
                </label>
                <button
                  onClick={() => runAssessment()}
                  disabled={running || !docText.trim()}
                  className="inline-flex items-center gap-2 rounded-md bg-gradient-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {running ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Running pipeline
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" /> Run assessment
                    </>
                  )}
                </button>
              </div>
              {files.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {files.map((f, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
                    >
                      {f.name}
                      <span className="text-foreground/60">· {(f.chars / 1000).toFixed(1)}k</span>
                    </span>
                  ))}
                  <button
                    onClick={clearFiles}
                    disabled={running}
                    className="text-[11px] text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline disabled:opacity-50"
                  >
                    Clear all
                  </button>
                </div>
              )}
              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Boss agent — missing info + action choices */}
            {bossPause && !report && (
              <div className="rounded-2xl border border-primary/40 bg-primary/5 p-6">
                <div className="flex items-center gap-2 text-primary">
                  <Sparkles className="h-4 w-4" />
                  <h3 className="text-lg font-semibold tracking-tight">Boss agent — material review</h3>
                </div>
                {bossPause.rationale && (
                  <p className="mt-2 text-sm text-foreground/90">{bossPause.rationale}</p>
                )}
                {bossPause.plan && (
                  <p className="mt-1 text-xs text-muted-foreground"><span className="font-medium">Plan:</span> {bossPause.plan}</p>
                )}

                {bossPause.missing_information.length > 0 && (
                  <div className="mt-4">
                    <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Missing from the uploaded material</div>
                    <ul className="mt-2 space-y-2">
                      {bossPause.missing_information.map((m, i) => (
                        <li key={i} className="rounded-lg border border-border bg-surface px-3 py-2 text-sm">
                          <div className="font-medium text-foreground">{m.item}</div>
                          <div className="text-xs text-muted-foreground">{m.why_it_matters}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {!showAnswerForm && bossPause.suggested_actions.length > 0 && (
                  <div className="mt-5">
                    <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Choose how to proceed</div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {bossPause.suggested_actions.map((a) => (
                        <button
                          key={a.id}
                          disabled={running}
                          onClick={() => {
                            if (a.kind === "answer_questions") {
                              if (bossPause.questions.length === 0) {
                                runAssessment({ clarifications: [], resume: true });
                              } else {
                                setShowAnswerForm(true);
                              }
                            } else if (a.kind === "proceed_anyway") {
                              runAssessment({ clarifications: [], resume: true });
                            } else if (a.kind === "add_material") {
                              setBossPause(null);
                              document.querySelector("textarea")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            } else if (a.kind === "narrow_scope") {
                              setBossPause(null);
                              document.querySelector("textarea")?.scrollIntoView({ behavior: "smooth", block: "center" });
                            } else if (a.kind === "cancel") {
                              setBossPause(null);
                              setRunning(false);
                            }
                          }}
                          className="rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm transition hover:border-primary hover:bg-primary/5 disabled:opacity-50"
                        >
                          <div className="font-medium text-foreground">{a.label}</div>
                          <div className="text-xs text-muted-foreground">{a.description}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {showAnswerForm && bossPause.questions.length > 0 && (
                  <>
                    <div className="mt-5 space-y-4">
                      {bossPause.questions.map((q, i) => (
                        <div key={i}>
                          <label className="text-sm font-medium text-foreground">{i + 1}. {q}</label>
                          <textarea
                            value={bossAnswers[i] ?? ""}
                            onChange={(e) => {
                              const next = bossAnswers.slice();
                              next[i] = e.target.value;
                              setBossAnswers(next);
                            }}
                            placeholder="Your answer…"
                            className="mt-1.5 h-20 w-full resize-y rounded-lg border border-input bg-background/60 p-3 text-sm focus:border-primary focus:outline-none"
                            disabled={running}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                      <button
                        onClick={() => setShowAnswerForm(false)}
                        disabled={running}
                        className="rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-muted-foreground transition hover:text-foreground disabled:opacity-50"
                      >
                        Back
                      </button>
                      <button
                        onClick={() => {
                          const qs = bossPause.questions;
                          const pairs = qs.map((q, i) => ({ question: q, answer: (bossAnswers[i] ?? "").trim() || "(no answer provided)" }));
                          runAssessment({ clarifications: pairs });
                        }}
                        disabled={running}
                        className="inline-flex items-center gap-2 rounded-md bg-gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                        Continue with these answers
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Report */}
            <div ref={reportRef}>
              {report ? (
                <ReportView report={report} onDownload={downloadReport} />
              ) : !bossPause ? (
                <ReportPlaceholder running={running} log={activeLog} />
              ) : null}
            </div>

            {/* Follow-up chat */}
            {report && (
              <FollowUpChat session={session} documentExcerpt={docText} />
            )}
          </div>

          {/* RIGHT — agent flow */}
          <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">
              Agent pipeline
            </div>
            {AGENTS.map((a, i) => {
              const st = agents[a.id];
              return (
                <div
                  key={a.id}
                  className={`relative rounded-xl border bg-surface px-4 py-3 transition ${
                    st.status === "running"
                      ? "border-primary/60 shadow-glow"
                      : st.status === "done"
                        ? "border-success/40"
                        : "border-border"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-md ${
                        st.status === "done"
                          ? "bg-success/15 text-success"
                          : st.status === "running"
                            ? "bg-primary/15 text-primary"
                            : "border border-border bg-surface-2 text-muted-foreground"
                      }`}
                    >
                      {st.status === "running" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : st.status === "done" ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <a.icon className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{a.name}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          0{i + 1}
                        </span>
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{a.tagline}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function labelFor(agent: string) {
  if (agent === "assessment_revision") return "Assessment (revision)";
  const a = AGENTS.find((x) => x.id === agent);
  return a?.name ?? agent;
}

function ReportPlaceholder({ running, log }: { running: boolean; log: string[] }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface/40 p-10 text-center">
      {running ? (
        <>
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
          <h3 className="mt-4 text-lg font-medium">Agents are working…</h3>
          <div className="mx-auto mt-4 max-w-md space-y-1 text-left font-mono text-xs text-muted-foreground">
            {log.slice(-8).map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </>
      ) : (
        <>
          <Sparkles className="mx-auto h-6 w-6 text-primary" />
          <h3 className="mt-4 text-lg font-medium">Your report will appear here</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Six sections, facts and assumptions kept separate, every claim cited.
          </p>
        </>
      )}
    </div>
  );
}

function ReportView({ report, onDownload }: { report: ReportResult; onDownload: () => void }) {
  return (
    <div className="space-y-4">
      <div className="border-gradient rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-primary">Executive summary</div>
            <p className="mt-2 text-sm leading-relaxed text-foreground">
              {report.executive_summary}
            </p>
          </div>
          <button
            onClick={onDownload}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs font-medium transition hover:bg-surface"
          >
            <Download className="h-3.5 w-3.5" /> Markdown
          </button>
        </div>
      </div>

      {report.sections.map((s, i) => (
        <article key={i} className="rounded-2xl border border-border bg-surface p-6">
          <h3 className="text-lg font-semibold tracking-tight">{s.title}</h3>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
            {s.body_markdown}
          </p>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <Pile label="Uploaded-doc facts" items={s.facts} tone="success" />
            <Pile label="Assumptions" items={s.assumptions} tone="warning" />
            <Pile
              label="Regulatory references"
              items={(s.regulatory_references && s.regulatory_references.length ? s.regulatory_references : s.citations) ?? []}
              tone="primary"
            />
            <Pile label="Optional sources" items={s.optional_sources ?? []} tone="muted" />
            <Pile label="System reasoning" items={s.system_reasoning ?? []} tone="muted" />
          </div>
        </article>
      ))}
    </div>
  );
}

function Pile({
  label,
  items,
  tone,
}: {
  label: string;
  items: string[];
  tone: "success" | "warning" | "primary" | "muted";
}) {
  const toneClass =
    tone === "success"
      ? "text-success border-success/30 bg-success/5"
      : tone === "warning"
        ? "text-warning border-warning/30 bg-warning/5"
        : tone === "primary"
          ? "text-primary border-primary/30 bg-primary/5"
          : "text-muted-foreground border-border bg-muted/30";
  return (
    <div className={`rounded-lg border p-3 ${toneClass}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{label}</div>
      <ul className="mt-2 space-y-1.5 text-xs text-foreground/90">
        {items.length ? (
          items.map((it, i) => <li key={i}>• {it}</li>)
        ) : (
          <li className="text-muted-foreground">—</li>
        )}
      </ul>
    </div>
  );
}

function renderReportMarkdown(r: ReportResult): string {
  const parts = [
    `# EU AI Act preliminary assessment`,
    ``,
    `> ${r.executive_summary}`,
    ``,
  ];
  for (const s of r.sections) {
    parts.push(`## ${s.title}`, ``, s.body_markdown, ``);
    if (s.facts.length)
      parts.push(`**Uploaded-doc facts:**`, ...s.facts.map((x) => `- ${x}`), ``);
    if (s.assumptions.length)
      parts.push(`**Assumptions:**`, ...s.assumptions.map((x) => `- ${x}`), ``);
    const regs = s.regulatory_references && s.regulatory_references.length ? s.regulatory_references : s.citations;
    if (regs && regs.length)
      parts.push(`**Regulatory references:**`, ...regs.map((x) => `- ${x}`), ``);
    if (s.optional_sources && s.optional_sources.length)
      parts.push(`**Optional sources:**`, ...s.optional_sources.map((x) => `- ${x}`), ``);
    if (s.system_reasoning && s.system_reasoning.length)
      parts.push(`**System reasoning:**`, ...s.system_reasoning.map((x) => `- ${x}`), ``);
  }
  parts.push(`---`, `*This output is informational and is not legal advice.*`);
  return parts.join("\n");
}

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

function FollowUpChat({
  session,
  documentExcerpt,
}: {
  session: Record<string, unknown>;
  documentExcerpt: string;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  const suggestions = [
    "Why was this risk level chosen?",
    "What evidence is missing to confirm the classification?",
    "Which transparency obligations apply to my deployment?",
    "If I'm a deployer, what are my immediate next steps?",
  ];

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || streaming) return;
    setError(null);
    const next: ChatMsg[] = [...messages, { role: "user", content: q }, { role: "assistant", content: "" }];
    setMessages(next);
    setInput("");
    setStreaming(true);

    try {
      const res = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session,
          document_excerpt: documentExcerpt,
          messages: next.slice(0, -1), // exclude empty assistant placeholder
        }),
      });
      if (!res.ok || !res.body) throw new Error(`Request failed: ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => {
          const copy = m.slice();
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chat error");
      setMessages((m) => m.slice(0, -1)); // drop placeholder
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-primary" />
        <h3 className="text-lg font-semibold tracking-tight">Follow-up questions</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Ask the agent anything about this assessment. Answers stay grounded in your uploaded docs
        and the retrieved regulatory corpus for this session.
      </p>

      {messages.length === 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div
          ref={scrollRef}
          className="mt-4 max-h-[480px] space-y-3 overflow-y-auto rounded-lg border border-border bg-background/40 p-4"
        >
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-surface text-foreground/90"
                }`}
              >
                {m.content ||
                  (streaming && i === messages.length - 1 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null)}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-4 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a follow-up about this assessment…"
          disabled={streaming}
          className="flex-1 rounded-lg border border-input bg-background/60 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="inline-flex items-center gap-2 rounded-md bg-gradient-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Send
        </button>
      </form>
    </div>
  );
}

