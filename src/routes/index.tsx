import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, FileText, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { AGENTS } from "@/lib/agents-meta";
import { REGULATORY_CORPUS } from "@/lib/corpus";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lexicon — Multi-agent EU AI Act compliance assessment" },
      {
        name: "description",
        content:
          "Upload a use-case document and six specialised agents produce a citation-grounded preliminary EU AI Act assessment in minutes.",
      },
      { property: "og:title", content: "Lexicon — Multi-agent EU AI Act compliance" },
      {
        property: "og:description",
        content:
          "Six specialised agents. One citation-grounded EU AI Act preliminary assessment.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <Hero />
        <AgentGrid />
        <HowItWorks />
        <CorpusSection />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

function Hero() {
  return (
    <section className="bg-hero relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 pt-24 pb-32 text-center">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
          <Sparkles className="h-3 w-3 text-primary" />
          Built for the EU AI Act compliance hackathon
        </div>
        <h1 className="mx-auto mt-6 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
          Preliminary <span className="text-gradient">EU AI Act</span> assessments,<br />
          composed by six specialised agents.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          Upload a technical spec, vendor whitepaper, or process note. Lexicon's agent pipeline
          extracts facts, retrieves the right regulatory chunks, drafts the assessment, critiques
          its own evidence, and composes a six-section report — every claim cited.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/assess"
            className="inline-flex items-center gap-2 rounded-md bg-gradient-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-95"
          >
            Run an assessment
          </Link>
          <a
            href="#agents"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface/60 px-5 py-3 text-sm font-medium text-foreground backdrop-blur transition hover:bg-surface-2"
          >
            See the agents
          </a>
        </div>

        <div className="mx-auto mt-20 grid max-w-4xl grid-cols-3 gap-px overflow-hidden rounded-2xl border border-border bg-border text-left shadow-elevated">
          {[
            { k: "6", v: "Specialised agents" },
            { k: "1", v: "Built-in regulatory corpus" },
            { k: "<2 min", v: "Per assessment" },
          ].map((s) => (
            <div key={s.v} className="bg-surface p-6">
              <div className="text-3xl font-semibold tracking-tight text-gradient">{s.k}</div>
              <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{s.v}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function AgentGrid() {
  return (
    <section id="agents" className="mx-auto max-w-6xl px-6 py-24">
      <div className="mb-12 max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          <Workflow className="h-3 w-3 text-primary" /> The pipeline
        </div>
        <h2 className="mt-4 text-4xl font-semibold tracking-tight">Six subagents, each with one job. One boss deciding.</h2>
        <p className="mt-3 text-muted-foreground">
          Explicit handoffs make every step inspectable. No black-box single prompt.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {AGENTS.map((a, i) => (
          <article
            key={a.id}
            className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-6 transition hover:border-primary/40 hover:bg-surface-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-primary">
                <a.icon className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
            </div>
            <h3 className="mt-5 text-lg font-semibold tracking-tight">{a.name}</h3>
            <p className="mt-1 text-sm font-medium text-primary/90">{a.tagline}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      n: "01",
      icon: FileText,
      title: "Upload use-case material",
      body: "Paste your use-case description or upload a doc. Intake classifies and chunks it into a session-scoped namespace — strictly separate from the regulatory corpus.",
    },
    {
      n: "02",
      icon: ShieldCheck,
      title: "Agents reason and cross-check",
      body: "Facts → retrieval → assessment → critique. The critique agent can send the assessment back with specific revision instructions when evidence is thin.",
    },
    {
      n: "03",
      icon: BookOpen,
      title: "Get a cited six-section report",
      body: "Facts, assumptions and citations are kept separate. Every conclusion traces back to an Article or guideline. Export-ready.",
    },
  ];
  return (
    <section id="how" className="border-y border-border/60 bg-surface/40">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-4xl font-semibold tracking-tight">How it works</h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl border border-border bg-surface p-8">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm text-primary">{s.n}</span>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CorpusSection() {
  return (
    <section id="corpus" className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid gap-12 md:grid-cols-2 md:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground">
            <Library className="h-3 w-3 text-primary" /> Built-in corpus
          </div>
          <h2 className="mt-4 text-4xl font-semibold tracking-tight">
            Pre-indexed regulatory knowledge
          </h2>
          <p className="mt-3 text-muted-foreground">
            The corpus is loaded at startup and lives in a separate namespace from your uploads,
            so every citation is traceable to its source type — legislation, official guidance,
            or national implementation.
          </p>
        </div>
        <div className="space-y-2">
          {REGULATORY_CORPUS.slice(0, 6).map((c) => (
            <div
              key={c.id}
              className="flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3"
            >
              <span
                className={`mt-1 inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  c.source === "legislation"
                    ? "bg-primary/15 text-primary"
                    : c.source === "official-guidance"
                      ? "bg-accent/15 text-accent"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {c.source.replace("-", " ")}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{c.title}</div>
                <div className="truncate text-xs text-muted-foreground">{c.citation}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Library({ className }: { className?: string }) {
  return <BookOpen className={className} />;
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-24 text-center">
      <div className="border-gradient rounded-3xl p-12 shadow-elevated">
        <h2 className="text-4xl font-semibold tracking-tight">
          Ready to assess your AI system?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Paste a use-case description and watch six agents do their work in under two minutes.
        </p>
        <Link
          to="/assess"
          className="mt-8 inline-flex items-center gap-2 rounded-md bg-gradient-primary px-5 py-3 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-95"
        >
          Start an assessment
        </Link>
      </div>
    </section>
  );
}
