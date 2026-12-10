

<div align="center">

[Live Demo](https://fiveguys-1.lovable.app/) · [Quick Start](#quick-start) · [Architecture](#architecture) · [Contributing](#contributing)

<br />

[![GitHub Stars](https://img.shields.io/github/stars/phuocvu911/lexicon-ai?labelColor=333333&color=666666&logo=github)](https://github.com/phuocvu911/lexicon-ai)
[![Last Commit](https://img.shields.io/github/last-commit/phuocvu911/lexicon-ai?labelColor=333333&color=666666)](https://github.com/phuocvu911/lexicon-ai/commits/main)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/phuocvu911/lexicon-ai?labelColor=333333&color=666666)](https://github.com/phuocvu911/lexicon-ai/graphs/commit-activity)
[![Open Issues](https://img.shields.io/github/issues/phuocvu911/lexicon-ai?labelColor=333333&color=666666)](https://github.com/phuocvu911/lexicon-ai/issues)

[![TypeScript](https://img.shields.io/badge/TypeScript-333333?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-333333?logo=react&logoColor=61DAFB)](https://react.dev/)
[![Mistral AI](https://img.shields.io/badge/Mistral%20AI-333333?logo=mistral-ai&logoColor=white)](https://mistral.ai/)

</div>

Lexicon is an open-source, multi-agent web app for preliminary, citation-grounded EU AI Act assessments. Paste a use-case description or upload supporting material, and a boss orchestrator routes it through six specialist agents to produce a structured report with facts, assumptions, and regulatory citations kept distinct.

It is built for fast, inspectable early-stage analysis—not a black-box legal opinion. Every report is informational only and should be validated by qualified legal counsel.

<img alt="Lexicon — multi-agent EU AI Act compliance assessment" src="https://github.com/user-attachments/assets/db67e752-6e94-45c1-ab50-93e1089d5a49" />

## Features

- **Boss-led triage:** Checks whether critical details are missing before analysis begins, then asks focused clarification questions when needed.
- **Six specialist agents:** Document intake, fact extraction, regulatory retrieval, assessment, critique, and report composition each have a defined responsibility.
- **Citation-grounded reasoning:** Retrieves from a built-in corpus covering the EU AI Act, Commission guidance, GPAI material, and Finnish implementation content.
- **Evidence discipline:** Separates known facts, assumptions, uncertainties, and citations so conclusions can be reviewed rather than merely trusted.
- **Practical inputs:** Accepts pasted use-case descriptions and uploaded PDF or text documents.
- **Actionable output:** Produces a six-section, exportable Markdown report and supports evidence-grounded follow-up questions.

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/)
- A [Mistral API key](https://console.mistral.ai/)

### Run locally

```bash
git clone https://github.com/phuocvu911/lexicon-ai.git
cd lexicon-ai
bun install
export MISTRAL_API_KEY="your-mistral-api-key"
bun run dev
```

The assessment and follow-up endpoints require `MISTRAL_API_KEY`. Keep credentials out of source control and configure them through your local environment or deployment platform.

## Architecture

```text
Uploaded or pasted material
            │
            ▼
    Boss Orchestrator
            │
            ▼
     Document Intake
            │
            ▼
     Fact Extraction
            │
            ▼
  Regulatory Retrieval
            │
            ▼
       Assessment
            │
            ▼
        Critique ─────► revision instructions when evidence is weak
            │
            ▼
     Report Composer
            │
            ▼
  Cited preliminary assessment
```

Uploaded material stays logically separate from the built-in regulatory corpus for the assessment session. The critique stage challenges weakly supported conclusions and identifies information gaps before the final report is composed.

## How It Works

1. **Provide a use case.** Paste a technical description, vendor whitepaper, process note, or upload supporting files.
2. **Resolve critical gaps.** The boss orchestrator asks for missing information such as intended users, affected people, deployment context, automation level, or GPAI usage.
3. **Run the pipeline.** Specialist agents classify the material, extract facts, select relevant sources, assess the use case, and critique the evidence.
4. **Review the report.** Lexicon presents a cited, six-section preliminary assessment with explicit facts, assumptions, uncertainties, and next steps.

## Built With

- [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/)
- [TanStack Start](https://tanstack.com/start) and [TanStack Router](https://tanstack.com/router)
- [Vite](https://vite.dev/) and [Tailwind CSS](https://tailwindcss.com/)
- [Mistral AI](https://mistral.ai/) chat-completions API
- [Cloudflare Workers](https://workers.cloudflare.com/) deployment support

## Development

| Command | Description |
| --- | --- |
| `bun run dev` | Start the development server. |
| `bun run build` | Create a production build. |
| `bun run preview` | Preview the production build locally. |
| `bun run lint` | Run ESLint. |
| `bun run format` | Format the project with Prettier. |

## Deployment

The project includes a Cloudflare-compatible server entry and Wrangler configuration. Provide `MISTRAL_API_KEY` in the environment used by your deployment before running the production build or deploying the worker.

## Security & Data Handling

Lexicon sends assessment requests to the configured Mistral API endpoint. Do not submit confidential or personal information unless doing so complies with your organisation’s security, privacy, and data-retention requirements.

## Contributing

Contributions and feedback are welcome. Please [open an issue](https://github.com/phuocvu911/lexicon-ai/issues) to report a bug, propose an improvement, or discuss a larger change before implementing it.

## License

No license has been declared for this repository yet.
