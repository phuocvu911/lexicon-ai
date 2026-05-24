import { FileText, Search, Library, Scale, AlertTriangle, FileCheck2, Crown } from "lucide-react";

export const AGENTS = [
  {
    id: "boss",
    name: "Boss Orchestrator",
    icon: Crown,
    tagline: "Triages the case, asks for missing info early",
    detail:
      "Runs first. Reads the uploaded material and decides whether the pipeline has enough to produce a reliable assessment. If critical facts are missing (intended users, affected persons, deployment context, automation level, GPAI usage, etc.), it pauses the pipeline and asks the user a short list of clarifying questions before any data analysis begins. Once answers are provided, it routes the case through the six specialist subagents.",
  },
  {
    id: "intake",
    name: "Document Intake",
    icon: FileText,
    tagline: "Classifies + chunks uploaded material",
    detail:
      "Decides whether the upload is a technical spec, vendor whitepaper, policy doc, or process note. Tags every chunk with the source type and stores it in a session-scoped namespace, separate from the regulatory corpus.",
  },
  {
    id: "facts",
    name: "Fact Extraction",
    icon: Search,
    tagline: "Structured extraction with explicit uncertainty",
    detail:
      "Pulls purpose, users, affected persons, sector, input data, outputs, automation level, human oversight, GPAI usage, and AI-generated content. Flags ambiguities as uncertainties instead of silently resolving them.",
  },
  {
    id: "retrieval",
    name: "Regulatory Retrieval",
    icon: Library,
    tagline: "Selects relevant corpus chunks",
    detail:
      "Given the extracted facts, decides which parts of the AI Act, Commission guidelines, GPAI Code of Practice, and Finnish implementation material are relevant — labelling every chunk with its source type.",
  },
  {
    id: "assessment",
    name: "Assessment",
    icon: Scale,
    tagline: "Definition · risk · transparency · GPAI · role",
    detail:
      "Produces the preliminary AI Act assessment: AI system definition check, risk classification (Annex III), prohibited practice screen, transparency obligations, GPAI obligations, and provider vs deployer role. Every claim is grounded in a cited article.",
  },
  {
    id: "critique",
    name: "Critique",
    icon: AlertTriangle,
    tagline: "Catches weak evidence, triggers revisions",
    detail:
      "Asks whether each conclusion is supported by the uploaded docs or merely assumed. Sends the assessment back with specific revision instructions when evidence is weak, and writes the missing-info list and follow-up questions.",
  },
  {
    id: "report",
    name: "Report Composer",
    icon: FileCheck2,
    tagline: "Assembles facts and gap.",
    detail:
      "Assembles output sections, enforces fact/assumption/citation separation, adds the not-legal-advice disclaimer, and produces the export-ready report.",
  },
] as const;

export type AgentId = (typeof AGENTS)[number]["id"];
