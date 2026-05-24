# Lexicon Project Deck (.pptx)

Generate a polished, downloadable PowerPoint about the Lexicon project so far, saved to `/mnt/documents/lexicon-overview.pptx`.

## Style

- **Palette (Navy Trust):** `#0f1b3d` (primary navy), `#1e3a5f` (deep blue), `#3b6fa0` (accent blue), `#e8edf3` (ice), white.
- **Type:** Calibri body, Cambria headings. Titles 40–48pt, body 20–24pt.
- **Layout motif:** Dark navy title/closing slides; light ice/white content slides ("sandwich"). Each content slide has a kicker label, big title, and one visual element (icon row, 2×3 grid, comparison columns, or stat callouts) — no plain bulleted text-only slides.

## Slide outline (~14 slides)

1. **Title** — "Lexicon · Multi-agent EU AI Act compliance assessment" + hackathon tagline (dark navy).
2. **The problem** — EU AI Act compliance is dense, citation-heavy, slow; SMEs can't afford a compliance team. Stat callouts.
3. **The solution** — Upload a doc → preliminary, citation-grounded assessment in <2 min. 3-stat strip (6 subagents / 1 boss / <2 min).
4. **How it works** — Linear pipeline diagram: Boss → Intake → Facts → Retrieval → Assessment ↔ Critique → Report.
5. **The boss** — Crown icon, role: triage + clarifying questions before pipeline runs.
6. **The six subagents (overview)** — 2×3 icon grid with name + one-line tagline from `agents-meta.ts`.
7. **Intake & Facts** — Two-column detail cards from agents-meta detail text.
8. **Retrieval & Assessment** — Two-column detail cards; emphasize Annex III, prohibited, transparency, GPAI, role.
9. **Critique & Report** — Two-column; highlight the critique→revision loop and fact/assumption/citation separation.
10. **Technical architecture** — TanStack Start + server functions, Supabase, Mistral AI gateway. Simple stack diagram.
11. **LLM model strategy** — Table: per-agent `mistral-large-latest` vs `mistral-small-latest` (preferSmall), maxTokens, timeout — from the prior analysis.
12. **Regulatory corpus** — What's built-in (AI Act, Commission guidelines, GPAI Code of Practice, Finnish implementation); session-scoped uploads kept separate.
13. **Differentiation** — Citation-grounded · self-critique loop · fact/assumption separation · not-legal-advice disclaimer. 4 icon cards.
14. **Next steps / closing** — Roadmap (broader corpus, multi-doc cases, export formats) + CTA (dark navy).

## Technical approach

- Use the **pptx skill** with `pptxgenjs` (Node) — no template available, build from scratch.
- Write generator to `/tmp/build_deck.js`, run with `node`, output to `/mnt/documents/lexicon-overview.pptx`.
- Pull agent names/taglines/details directly from `src/lib/agents-meta.ts` so wording matches the app.
- Pull LLM-model table from the prior analysis (Boss/Critique/Revision use small-first; others large-first).
- **Mandatory QA:** convert .pptx → PDF via LibreOffice → render each slide as JPG via `pdftoppm` → visually inspect every slide for overflow, contrast, overlap, leftover placeholders. Fix and re-render until clean. Report findings.
- Deliver via `<presentation-artifact path="lexicon-overview.pptx" mime_type="application/vnd.openxmlformats-officedocument.presentationml.presentation">`.

## Out of scope

- No changes to the app code, routes, or UI.
- No new dependencies in the project (generator runs in sandbox only).
