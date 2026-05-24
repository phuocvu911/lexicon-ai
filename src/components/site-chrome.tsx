import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary shadow-glow">
            <ShieldCheck className="h-4 w-4 text-primary-foreground" />
          </div>
          <span>Lexicon<span className="text-muted-foreground">.ai</span></span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="/#agents" className="transition hover:text-foreground">Agents</a>
          <a href="/#how" className="transition hover:text-foreground">How it works</a>
          <a href="/#corpus" className="transition hover:text-foreground">Corpus</a>
        </nav>
        <Link
          to="/assess"
          className="inline-flex h-9 items-center rounded-md bg-gradient-primary px-4 text-sm font-medium text-primary-foreground shadow-glow transition hover:opacity-90"
        >
          Start assessment
        </Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-32 border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <p>© 2026 Lexicon. Built for the AI For Good hackathon.</p>
        <p className="max-w-md text-xs">
          Output from this tool is informational only and does not constitute legal advice.
          Always validate findings with qualified counsel.
        </p>
      </div>
    </footer>
  );
}
