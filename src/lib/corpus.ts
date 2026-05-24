// Built-in EU AI Act regulatory corpus.
//
// Structured into 24 chunks that follow the natural legal hierarchy of
// Regulation (EU) 2024/1689 (recitals → chapters → annexes). Each chunk:
//   • never splits mid-article,
//   • carries metadata (chapter, article_range, section_title, topic_tags),
//   • opens with a 2–3 sentence plain-language summary,
//   • repeats the tail (~200 tokens) of the previous chunk as `overlap_with_prior`
//     so retrieval that hits a single chunk still sees the seam to its neighbour.
//
// In production this would be a vector store over the full Official Journal
// text; for this app we ship curated, citation-grounded summaries the
// Retrieval agent can select from.

export type CorpusSource =
  | "legislation"
  | "official-guidance"
  | "national-implementation";

export interface CorpusChunk {
  /** Stable id used by the Retrieval agent (`selected_chunk_ids`). */
  id: string;
  source: CorpusSource;
  title: string;
  citation: string;
  /** Full prompt-ready body: overlap + summary + substantive text. */
  text: string;
  tags: string[];
  url?: string;

  // ---- Structured metadata header (chunk_id == id) ----
  chunk_id: number;
  chapter: string;
  article_range: string;
  section_title: string;
  topic_tags: string[];
  /** 2–3 sentence plain-language summary of what the chunk covers. */
  summary: string;
  /** Last paragraph of the prior chunk, repeated verbatim (~200 tokens). */
  overlap_with_prior: string;
}

/** Compose the final `text` field from the structured pieces. */
function compose(
  overlap: string,
  summary: string,
  body: string,
): string {
  const parts: string[] = [];
  if (overlap.trim()) parts.push(`[Overlap with prior chunk]\n${overlap.trim()}`);
  parts.push(`[Summary]\n${summary.trim()}`);
  parts.push(`[Body]\n${body.trim()}`);
  return parts.join("\n\n");
}

// ---------- Chunk definitions ----------

const C1_OVERLAP = "";
const C1_SUMMARY =
  "Recitals 1–45 set out why the EU is regulating AI: to protect health, safety and fundamental rights while supporting innovation and the single market. They define the Regulation's scope (providers, deployers, importers, distributors), exclude purely military, national-security, research and personal-use AI, and explain how the Act sits alongside the GDPR, product-safety law and sectoral rules.";
const C1_BODY =
  "Recitals 1–13 frame the Regulation as a uniform legal framework for trustworthy AI across the internal market, balancing the protection of fundamental rights (Charter, dignity, non-discrimination, data protection, consumer protection, workers' rights) with the promotion of human-centric and trustworthy AI. Recitals 14–24 explain the technology-neutral definition of an AI system (machine-based, autonomy, adaptiveness, inference of outputs from inputs) and distinguish AI systems from simpler rule-based software. Recitals 25–31 define the territorial scope: the Regulation applies to providers placing AI on the EU market regardless of establishment, to deployers located in the EU, and to providers/deployers in third countries whose AI outputs are used in the EU. Recitals 32–39 carve out exclusions: AI systems exclusively for military, defence or national-security purposes, scientific research and development, pre-market testing in real-world conditions under safeguards, and purely personal non-professional use by natural persons. Recitals 40–45 clarify interaction with other Union law: GDPR and the Law Enforcement Directive continue to apply in full; sectoral product-safety legislation listed in Annex I remains the lead regime where applicable; the Digital Services Act, Digital Markets Act and platform-worker rules are unaffected.";

const C2_OVERLAP =
  "Recitals 40–45 clarify interaction with other Union law: GDPR and the Law Enforcement Directive continue to apply in full; sectoral product-safety legislation listed in Annex I remains the lead regime where applicable; the Digital Services Act, Digital Markets Act and platform-worker rules are unaffected.";
const C2_SUMMARY =
  "Recitals 46–100 explain the risk-based architecture: a small set of practices is banned outright, a larger set is classified as high-risk, and the rest is subject only to limited transparency duties or no obligations at all. They give the policy reasons behind the prohibitions in Article 5 and the high-risk classification in Article 6 / Annex III, and describe what the substantive requirements on high-risk systems are meant to achieve.";
const C2_BODY =
  "Recitals 46–55 motivate Article 5: subliminal/manipulative techniques, exploitation of vulnerabilities, social scoring, predictive policing based solely on profiling, untargeted scraping of facial images, emotion inference in the workplace and education, biometric categorisation on sensitive attributes, and real-time remote biometric identification in publicly accessible spaces for law enforcement are considered incompatible with Union values and are prohibited. Recitals 56–63 explain the rationale for treating biometrics, critical infrastructure, education, employment, essential services, law enforcement, migration and the administration of justice as high-risk under Annex III, and for the safety-component path in Article 6(1). Recitals 64–75 motivate the substantive requirements on high-risk systems: risk management, data and data governance, technical documentation, record-keeping/logging, transparency to deployers, human oversight, and accuracy/robustness/cybersecurity. Recitals 76–90 explain provider and deployer obligations, the importance of post-market monitoring and serious-incident reporting, and the role of importers, distributors and authorised representatives. Recitals 91–100 introduce the conformity-assessment regime, the CE marking, the EU declaration of conformity, and how harmonised standards and common specifications create a presumption of conformity.";

const C3_OVERLAP =
  "Recitals 91–100 introduce the conformity-assessment regime, the CE marking, the EU declaration of conformity, and how harmonised standards and common specifications create a presumption of conformity.";
const C3_SUMMARY =
  "Recitals 101–180 cover the governance, enforcement, transparency, GPAI and final-provisions rationale. They explain the AI Office, the AI Board, national competent and market-surveillance authorities, the EU database, regulatory sandboxes, the special regime for general-purpose AI models (including those with systemic risk), Article 50 transparency duties, penalties and the staged entry into application.";
const C3_BODY =
  "Recitals 101–115 motivate Chapter IV (Art. 50) transparency: users must know when they are interacting with an AI system, when content is AI-generated (watermarking of synthetic audio/image/video/text), and when deep-fakes or AI-generated text on matters of public interest are published. Recitals 116–135 explain the GPAI regime in Chapter V: documentation, downstream-provider information, copyright policy, training-content summary, and additional obligations for GPAI models with systemic risk (model evaluation, adversarial testing, serious-incident reporting, cybersecurity). Recitals 136–145 introduce regulatory sandboxes and real-world testing as innovation-support measures, with particular attention to SMEs and start-ups. Recitals 146–160 explain the governance architecture: AI Office within the Commission, European AI Board, Advisory Forum, Scientific Panel, and national competent and market-surveillance authorities. Recitals 161–170 motivate the EU database for high-risk AI, market surveillance powers, the right to lodge complaints, and the right to explanation of individual decisions. Recitals 171–180 set out penalties (administrative fines capped as a percentage of worldwide turnover or fixed amounts, with lower caps for SMEs), the role of delegated and implementing acts, and the staggered dates of application — prohibitions first, then GPAI rules, then the bulk of the high-risk obligations.";

const C4_OVERLAP =
  "Recitals 171–180 set out penalties (administrative fines capped as a percentage of worldwide turnover or fixed amounts, with lower caps for SMEs), the role of delegated and implementing acts, and the staggered dates of application — prohibitions first, then GPAI rules, then the bulk of the high-risk obligations.";
const C4_SUMMARY =
  "Chapter I (Arts 1–4) is the gateway to the Regulation: it states the subject matter, scope, definitions and the AI literacy obligation. Article 3 is the canonical source for the definitions used throughout the Act — most importantly 'AI system', 'provider', 'deployer', 'general-purpose AI model', 'high-risk', and 'publicly accessible space'.";
const C4_BODY =
  "Article 1 — Subject matter: harmonised rules for the placing on the market, putting into service and use of AI systems in the Union; rules for prohibited practices, high-risk systems, transparency, GPAI models, market monitoring, governance and enforcement; measures to support innovation, especially for SMEs.\n\nArticle 2 — Scope: applies to (a) providers placing AI on the EU market or putting it into service, irrespective of establishment; (b) deployers in the EU; (c) providers and deployers in third countries where the output is used in the EU; (d) importers, distributors, product manufacturers, authorised representatives, and affected persons in the EU. Excludes: military/defence/national-security AI, public-authority cooperation with third countries on law enforcement under international agreements, scientific R&D, pre-market testing under safeguards, free and open-source AI (with carve-outs for high-risk and GPAI), and AI used purely for personal non-professional activity.\n\nArticle 3 — Definitions (selected): 'AI system' = machine-based system designed to operate with varying levels of autonomy, that may exhibit adaptiveness after deployment, and that for explicit or implicit objectives infers from the input it receives how to generate outputs (predictions, content, recommendations, decisions) that can influence physical or virtual environments. 'Provider' = develops or has developed and places on the market / puts into service under own name or trademark. 'Deployer' = uses the AI system under its authority (except purely personal use). 'General-purpose AI model' = model trained on large data using self-supervision at scale, displaying significant generality and capable of competently performing a wide range of distinct tasks. 'Substantial modification', 'safety component', 'biometric data', 'remote biometric identification', 'publicly accessible space', 'critical infrastructure', 'serious incident' are all defined here.\n\nArticle 4 — AI literacy: providers and deployers must take measures to ensure, to their best extent, a sufficient level of AI literacy of staff and persons dealing with the operation and use of AI systems on their behalf, taking into account their technical knowledge, experience, education and the context of use.";

const C5_OVERLAP =
  "Article 4 — AI literacy: providers and deployers must take measures to ensure, to their best extent, a sufficient level of AI literacy of staff and persons dealing with the operation and use of AI systems on their behalf, taking into account their technical knowledge, experience, education and the context of use.";
const C5_SUMMARY =
  "Chapter II consists of a single article — Article 5 — listing the AI practices that are prohibited in the Union. These are absolute bans: a system that falls within Art. 5 cannot be placed on the market, put into service or used, regardless of any documentation, oversight or conformity assessment.";
const C5_BODY =
  "Article 5(1) prohibits:\n(a) subliminal techniques beyond a person's consciousness, or purposefully manipulative/deceptive techniques, that materially distort behaviour and cause or are reasonably likely to cause significant harm;\n(b) exploitation of vulnerabilities due to age, disability or socio-economic situation, with the same harm test;\n(c) social scoring by public or private actors leading to detrimental or unfavourable treatment in unrelated contexts or that is unjustified/disproportionate;\n(d) risk assessments of natural persons to predict criminal offences based solely on profiling or personality traits (predictive policing) — narrow exception for systems supporting human assessment of involvement in criminal activity based on objective and verifiable facts directly linked to the activity;\n(e) creating or expanding facial-recognition databases through untargeted scraping of facial images from the internet or CCTV;\n(f) inferring emotions of natural persons in WORKPLACE and EDUCATIONAL INSTITUTIONS, except for medical or safety reasons — applies to ANY deployer (private employers included);\n(g) biometric categorisation systems that categorise natural persons individually based on biometric data to deduce or infer race, political opinions, trade-union membership, religious or philosophical beliefs, sex life or sexual orientation (narrow law-enforcement exception for lawfully-acquired datasets);\n(h) real-time remote biometric identification (RBI) in publicly accessible spaces for the purposes of law enforcement, except for narrowly defined cases (targeted search for specific victims, prevention of imminent threat to life or terrorist attack, localisation/identification of suspects of specific serious crimes) and only with prior authorisation by a judicial or independent administrative authority.\n\nArticle 5(2)–(7) detail authorisation procedures, fundamental-rights impact assessments and notification duties for the law-enforcement RBI exception. Member States may introduce stricter national rules.\n\nInterplay nuance: (f) and (g) are NOT gated on law-enforcement purpose — they apply broadly. (h) IS gated on law-enforcement purpose; private real-time RBI in publicly accessible spaces is governed by Annex III(1)(a) as high-risk rather than prohibited.";

const C6_OVERLAP =
  "(h) real-time remote biometric identification (RBI) in publicly accessible spaces for the purposes of law enforcement, except for narrowly defined cases. Private real-time RBI in publicly accessible spaces is governed by Annex III(1)(a) as high-risk rather than prohibited.";
const C6_SUMMARY =
  "Chapter III §1 sets the rules that decide whether an AI system is high-risk. Article 6 provides two paths to high-risk (safety component of a regulated product, or Annex III use case); Article 7 lets the Commission amend Annex III by delegated act; Annex III is the operative list.";
const C6_BODY =
  "Article 6(1) — Safety-component path: an AI system is high-risk if it is intended to be used as a safety component of a product, or is itself a product, covered by Union harmonisation legislation listed in Annex I, AND that product is required to undergo a third-party conformity assessment.\n\nArticle 6(2) — Annex III path: an AI system referred to in Annex III is considered high-risk.\n\nArticle 6(3) — Derogation: notwithstanding 6(2), an Annex III system is NOT high-risk if it does not pose a significant risk of harm to health, safety or fundamental rights, including by not materially influencing the outcome of decision-making. This applies when the system: (a) performs a narrow procedural task; (b) improves the result of a previously completed human activity; (c) detects decision-making patterns or deviations without replacing or influencing the previously completed human assessment without proper human review; or (d) performs a preparatory task to an assessment relevant for the Annex III use cases. The derogation does NOT apply when the system performs profiling of natural persons. Providers relying on the derogation must document the assessment and register the system.\n\nArticle 7 — Amendments to Annex III: the Commission may, by delegated act, add use cases, modify conditions, or remove use cases, based on criteria including the intended purpose, extent of use, nature and amount of data processed, degree of autonomy, potential harm, vulnerability of affected persons, reversibility of outcomes, and existing Union law remedies.\n\nAnnex III high-risk areas: (1) biometrics; (2) critical infrastructure; (3) education and vocational training; (4) employment, workers management and access to self-employment; (5) access to essential private and public services and benefits; (6) law enforcement; (7) migration, asylum and border control; (8) administration of justice and democratic processes. Each area is further qualified — e.g. Annex III(4) covers AI used to make or materially influence decisions ABOUT WORKERS (recruitment, ranking, task allocation, promotion/termination, performance evaluation, behavioural monitoring), not generic productivity tools used BY employees on non-person subject matter.";

const C7_OVERLAP =
  "Annex III high-risk areas: (1) biometrics; (2) critical infrastructure; (3) education and vocational training; (4) employment, workers management and access to self-employment; (5) access to essential private and public services and benefits; (6) law enforcement; (7) migration, asylum and border control; (8) administration of justice and democratic processes.";
const C7_SUMMARY =
  "Chapter III §2 (Arts 8–15) lists the substantive requirements that every high-risk AI system must meet before it can be placed on the market. They are designed to be implemented through a quality management system and are the basis for the conformity assessment in Chapter III §7.";
const C7_BODY =
  "Article 8 — Compliance with the requirements applies throughout the lifecycle and must take account of the intended purpose, the state of the art and the generally acknowledged risk management principles.\n\nArticle 9 — Risk management system: a continuous, iterative process across the entire lifecycle: identification and analysis of known and reasonably foreseeable risks, estimation of risks under intended use and reasonably foreseeable misuse, evaluation of post-market data, adoption of targeted risk-management measures (eliminate or reduce by design, mitigate, provide information to deployers, training). Special attention to persons under 18 and other vulnerable groups.\n\nArticle 10 — Data and data governance: training, validation and testing datasets must be relevant, sufficiently representative, free of errors and complete in view of the intended purpose. Examination for biases that may affect health, safety or fundamental rights or lead to discrimination. Processing of special-category personal data is permitted only for bias detection and correction under strict safeguards.\n\nArticle 11 — Technical documentation: must be drawn up before placing on the market and kept up-to-date; Annex IV specifies the minimum content (general description, design and development, monitoring/functioning/control, performance metrics, risk management, lifecycle changes, list of standards applied, declaration of conformity).\n\nArticle 12 — Record-keeping (logging): high-risk systems must technically allow for the automatic recording of events ('logs') over their lifetime, to ensure traceability appropriate to the intended purpose.\n\nArticle 13 — Transparency and provision of information to deployers: instructions for use that include identity/contact of provider, characteristics/capabilities/performance, known or foreseeable circumstances that may lead to risks, technical capabilities for explanation, performance on specific groups, input-data specifications, human-oversight measures, expected lifetime and maintenance.\n\nArticle 14 — Human oversight: design and development to enable effective oversight by natural persons during use — including understanding capacities/limits, remaining aware of automation bias, correctly interpreting output, deciding not to use or to override, and stopping the system. Specific reinforced oversight for Annex III(1)(a) remote biometric identification: a decision based on identification cannot be acted upon unless verified and confirmed by at least two natural persons with the necessary competence, training and authority.\n\nArticle 15 — Accuracy, robustness and cybersecurity: design and development to achieve appropriate levels of accuracy, robustness and cybersecurity throughout the lifecycle; resilience to errors, faults, inconsistencies, attempts to alter use or performance through third-party exploitation (including data poisoning, model poisoning, adversarial examples, confidentiality attacks).";

const C8_OVERLAP =
  "Article 15 — Accuracy, robustness and cybersecurity: design and development to achieve appropriate levels of accuracy, robustness and cybersecurity throughout the lifecycle; resilience to errors, faults, inconsistencies, and adversarial attempts (data poisoning, model poisoning, adversarial examples, confidentiality attacks).";
const C8_SUMMARY =
  "Chapter III §3 (Arts 16–27) sets out who has to do what for a high-risk AI system once it has been built. Providers carry the heaviest load (quality management, documentation, registration, post-market monitoring, corrective action), but importers, distributors, deployers and authorised representatives all have specific obligations — and a deployer can become a provider under Article 25.";
const C8_BODY =
  "Article 16 — Provider obligations: ensure compliance with the Chapter III §2 requirements; have a quality management system; draw up technical documentation; keep logs automatically generated by the system; carry out conformity assessment; draw up the EU declaration of conformity; affix CE marking; register in the EU database; take corrective actions; demonstrate compliance on reasoned request; comply with accessibility requirements.\n\nArticle 17 — Quality management system: a written, systematic and orderly QMS covering strategy for compliance, design control, development and quality control, examination and testing procedures, data management, risk management (Art. 9), post-market monitoring (Art. 72), serious-incident reporting (Art. 73), communication with authorities and notified bodies, record-keeping, resource management, and an accountability framework.\n\nArticle 18 — Documentation keeping for 10 years after placing on the market.\n\nArticle 19 — Automatically generated logs kept for at least 6 months unless other law requires otherwise.\n\nArticle 20 — Corrective actions and duty to inform when a provider considers or has reason to consider a system non-conforming.\n\nArticle 21 — Cooperation with competent authorities on reasoned request.\n\nArticle 22 — Authorised representatives: non-EU providers must appoint a written-mandate representative in the Union before placing a high-risk system on the market.\n\nArticles 23–24 — Importer and distributor obligations: verify conformity assessment, CE marking, declaration of conformity, instructions, registration; storage/transport conditions; corrective and reporting duties.\n\nArticle 25 — Responsibilities along the value chain: any distributor, importer, deployer or other third party becomes a PROVIDER of a high-risk system if it (a) puts its name/trademark on it, (b) makes a substantial modification, or (c) modifies the intended purpose so as to make it high-risk. The original provider must cooperate by providing information.\n\nArticle 26 — Deployer obligations: use according to instructions; assign human oversight to competent persons; ensure input data is relevant and representative for the intended purpose to the extent under their control; monitor operation; keep logs to the extent under their control; inform workers and their representatives before putting a high-risk system into service in the workplace; cooperate with authorities; carry out a data protection impact assessment under GDPR where applicable. Public-authority deployers and certain private deployers in the essential-services and law-enforcement areas must also carry out a fundamental-rights impact assessment.\n\nArticle 27 — Fundamental-rights impact assessment (FRIA): description of processes, period and frequency of use, categories of affected persons, specific risks of harm, human-oversight measures, measures to be taken if risks materialise. Results notified to the market surveillance authority.";

const C9_OVERLAP =
  "Article 27 — Fundamental-rights impact assessment: required for public-authority deployers and certain private deployers in essential services and law-enforcement areas, covering processes, affected persons, specific risks of harm, human-oversight measures, and mitigation. Results notified to the market surveillance authority.";
const C9_SUMMARY =
  "Chapter III §§4–6 (Arts 28–39) set up the institutional plumbing for third-party conformity assessment: each Member State designates a notifying authority, which assesses and notifies conformity-assessment bodies ('notified bodies') to the Commission and to other Member States. The articles set the competence, independence and operational requirements that notified bodies must meet on an ongoing basis.";
const C9_BODY =
  "Article 28 — Notifying authorities: each Member State designates at least one notifying authority responsible for setting up and carrying out the necessary procedures for the assessment, designation and notification of conformity-assessment bodies and for their monitoring. Must be objective, impartial and free from any conflicts of interest with notified bodies.\n\nArticle 29 — Application by a conformity-assessment body to become a notified body: lodged with the notifying authority of its Member State, accompanied by a description of the activities, conformity-assessment procedures, AI systems for which it claims competence, and an accreditation certificate from a national accreditation body where available.\n\nArticles 30–33 — Notification procedure, identification numbers, lists of notified bodies and their requirements: legal personality, independence from the providers they assess, operational independence (top management and assessment personnel not involved in design/manufacture), confidentiality, professional secrecy, sufficient personnel with relevant competence in AI, data and computing, and in fundamental rights.\n\nArticle 34 — Operational obligations: carry out conformity assessments proportionately, avoiding unnecessary burdens, taking due account of the size of the provider, the sector of operation, the structure and the degree of complexity of the AI system. Recognise mutual decisions where possible.\n\nArticle 35 — Identification numbers and lists published by the Commission.\n\nArticles 36–38 — Changes to notifications, challenges to the competence of notified bodies, peer evaluation, coordination among notified bodies via a sectoral group convened by the Commission.\n\nArticle 39 — Conformity assessment bodies of third countries may be notified under an agreement between the Union and that third country.";

const C10_OVERLAP =
  "Article 39 — Conformity assessment bodies of third countries may be notified under an agreement between the Union and that third country.";
const C10_SUMMARY =
  "Chapter III §7 (Arts 40–46) is the conformity assessment regime itself. It explains how harmonised standards and common specifications create a presumption of conformity, which assessment procedure (Annex VI internal control vs Annex VII notified-body involvement) applies to which kind of high-risk system, and how the CE marking and EU declaration of conformity are issued.";
const C10_BODY =
  "Article 40 — Harmonised standards and standardisation deliverables: AI systems and GPAI models that are in conformity with harmonised standards (or parts thereof) the references of which have been published in the Official Journal shall be presumed to be in conformity with the corresponding requirements of the Regulation.\n\nArticle 41 — Common specifications: the Commission may adopt, by implementing act, common specifications where harmonised standards are insufficient or do not exist; conformity with common specifications also confers a presumption of conformity.\n\nArticle 42 — Presumption of conformity with certain requirements (data and cybersecurity) where datasets have been trained and tested on data reflecting the specific geographical, behavioural, contextual or functional setting in which the system is intended to be used, and where systems have been certified or a statement of conformity issued under a cybersecurity scheme pursuant to Regulation (EU) 2019/881.\n\nArticle 43 — Conformity assessment procedure: for Annex III(2)–(8) high-risk systems (non-biometrics), the provider may follow Annex VI (internal control). For Annex III(1) biometrics systems, providers must choose between Annex VI (where harmonised standards or common specifications have been applied in full) and Annex VII (notified-body involvement, examination of the QMS and technical documentation). For Annex I safety-component systems, the conformity-assessment procedure under the relevant sectoral legislation applies, with the AI-Act requirements integrated. Substantial modifications trigger a new conformity assessment.\n\nArticle 44 — Certificates issued by notified bodies: at least one of the official Union languages, valid for the period indicated (not exceeding 5 years for Annex III; 4 years where Annex I applies), can be suspended, restricted, withdrawn.\n\nArticle 45 — Information obligations of notified bodies towards notifying authorities.\n\nArticle 46 — Derogation from conformity assessment procedure: market surveillance authorities may authorise placing on the market or putting into service of specific high-risk systems for exceptional reasons of public security, life and health, environmental protection or protection of key industrial and infrastructural assets; emergency derogations valid for the period of the exceptional circumstance, with notification to the Commission and other Member States.";

const C11_OVERLAP =
  "Article 46 — Derogation from conformity assessment procedure: market surveillance authorities may authorise placing on the market of specific high-risk systems for exceptional reasons of public security, life and health, environmental protection or protection of key industrial and infrastructural assets, with notification to the Commission and other Member States.";
const C11_SUMMARY =
  "Chapter III §§8–9 (Arts 47–51) cover the formal output of the assessment — the EU declaration of conformity and the CE marking — and the registration of high-risk systems in the EU database before they are placed on the market or put into service.";
const C11_BODY =
  "Article 47 — EU declaration of conformity: drawn up by the provider for each high-risk system, kept at the disposal of national competent authorities for 10 years, content set out in Annex V, translated into a language easily understood by authorities of the Member States in which the system is placed on the market.\n\nArticle 48 — CE marking: subject to the general principles set out in Regulation (EC) No 765/2008; affixed visibly, legibly and indelibly to the high-risk system, or to its packaging or accompanying documentation where this is not possible because of the nature of the system. For digitally provided high-risk systems, a digital CE marking is used, easily accessible at least through the interface or via a machine-readable code. Identification number of the notified body follows the CE marking where applicable.\n\nArticle 49 — Registration: before placing on the market or putting into service a high-risk system listed in Annex III (other than certain critical-infrastructure systems), the provider — and, for public-authority deployers, also the deployer — registers itself and the system in the EU database referred to in Article 71. Providers who conclude that an Annex III system is NOT high-risk under the Art. 6(3) derogation must also register their assessment.\n\nChapter III §9 — Article 51 (where placed by recitals) addresses post-market and monitoring linkages picked up in Chapter IX. (Note: the running numbering of Arts 50–51 overlaps with Chapter IV in the consolidated text; see the next chunk for Article 50 transparency duties.)";

const C12_OVERLAP =
  "Article 49 — Registration in the EU database before placing on the market: applies to providers of Annex III high-risk systems and, for public-authority deployers, also to deployers. Providers who conclude that an Annex III system is NOT high-risk under the Art. 6(3) derogation must also register their assessment.";
const C12_SUMMARY =
  "Chapter IV (Art. 50) creates transparency duties for AI systems that are NOT necessarily high-risk but that interact with people, perceive emotions, categorise biometrically, or generate synthetic content. The duties are independent of and additional to any high-risk or prohibited-practice classification.";
const C12_BODY =
  "Article 50(1) — Providers of AI systems intended to interact directly with natural persons must ensure that the systems are designed and developed in such a way that the natural persons concerned are informed that they are interacting with an AI system, unless this is obvious from the circumstances and the context of use. Does not apply to AI systems authorised by law to detect, prevent, investigate or prosecute criminal offences, subject to appropriate safeguards for third-party rights.\n\nArticle 50(2) — Providers of AI systems, including general-purpose AI systems, generating synthetic audio, image, video or text content, must ensure that the outputs are marked in a machine-readable format and detectable as artificially generated or manipulated. Solutions must be effective, interoperable, robust and reliable as far as technically feasible, taking into account the specificities and limitations of various content types, implementation costs and the generally acknowledged state of the art. Does not apply where AI systems perform an assistive function for standard editing or do not substantially alter the input data, nor where authorised by law for criminal-law purposes.\n\nArticle 50(3) — Deployers of an emotion-recognition system or a biometric-categorisation system must inform the natural persons exposed thereto of the operation of the system, and process personal data in accordance with the GDPR / LED.\n\nArticle 50(4) — Deployers of an AI system that generates or manipulates image, audio or video constituting a deep-fake must disclose that the content has been artificially generated or manipulated. For AI-generated or AI-manipulated text published with the purpose of informing the public on matters of public interest, deployers must disclose that the text has been artificially generated or manipulated — unless the AI-generated content has undergone a process of human review or editorial control and a natural or legal person holds editorial responsibility for publication.\n\nArticle 50(5) — Information must be provided in a clear and distinguishable manner at the latest at the time of the first interaction or exposure, accessible to persons with disabilities.\n\nArticle 50(6)–(7) — Codes of practice at Union level may operationalise the obligations; the AI Office facilitates this work.\n\n(Note on numbering: in the consolidated text Articles 50 and 51 sit at the boundary between Chapters IV and V. Article 51 below opens Chapter V.)";

const C13_OVERLAP =
  "Article 50(4) — Deployers of AI generating deep-fakes must disclose the artificial nature of the content. For AI-generated text on matters of public interest the same disclosure applies unless content has undergone human review/editorial control with a person holding editorial responsibility.";
const C13_SUMMARY =
  "Chapter V (Arts 51–56) creates a self-standing regime for general-purpose AI (GPAI) models. It defines when a GPAI model is considered to have systemic risk, the baseline obligations for all GPAI providers, the additional obligations for systemic-risk models, and the role of voluntary codes of practice as a route to compliance.";
const C13_BODY =
  "Article 51 — Classification of GPAI models with systemic risk: a GPAI model has systemic risk if it has high-impact capabilities evaluated on the basis of appropriate technical tools and methodologies, including indicators and benchmarks. A model is presumed to have high-impact capabilities when the cumulative amount of compute used for its training measured in FLOPs is greater than 10^25. The Commission may designate other models as having systemic risk by reference to additional criteria (Annex XIII): number of parameters, dataset quality/size, input/output modalities, benchmarks, reach, registered business users.\n\nArticle 52 — Procedure: providers must notify the Commission without delay where their model meets the FLOPs threshold; providers may submit arguments to demonstrate that, exceptionally, their model does not present systemic risks.\n\nArticle 53 — Obligations for ALL providers of GPAI models: draw up and keep up-to-date technical documentation (Annex XI); make information available to downstream providers integrating the model (Annex XII); put in place a policy to comply with Union copyright law, including identification of and compliance with reservations of rights under Article 4(3) of Directive (EU) 2019/790; draw up and make publicly available a sufficiently detailed summary about the content used for training (template provided by the AI Office). Open-source models released under a free and open-source licence are exempt from the documentation duties unless they have systemic risk; the copyright policy and training-content summary still apply.\n\nArticle 54 — Authorised representative for non-EU GPAI providers.\n\nArticle 55 — Additional obligations for providers of GPAI models with SYSTEMIC RISK: perform model evaluation in accordance with standardised protocols and tools reflecting the state of the art, including conducting and documenting adversarial testing; assess and mitigate possible systemic risks at Union level, including their sources; keep track of, document and report without undue delay to the AI Office and, as appropriate, to national competent authorities, relevant information about serious incidents and possible corrective measures; ensure an adequate level of cybersecurity protection for the model and its physical infrastructure.\n\nArticle 56 — Codes of practice: the AI Office encourages and facilitates the drawing up of codes of practice at Union level to contribute to the proper application of the Regulation, taking into account international approaches. Adherence to an approved code creates a rebuttable presumption of compliance with the obligations covered by the code.";

const C14_OVERLAP =
  "Article 56 — Codes of practice: the AI Office encourages and facilitates the drawing up of codes of practice at Union level. Adherence to an approved code creates a rebuttable presumption of compliance with the GPAI obligations covered by the code.";
const C14_SUMMARY =
  "Chapter VI (Arts 57–63) is the innovation chapter: AI regulatory sandboxes that Member States must establish, real-world testing of high-risk AI systems outside sandboxes, and specific measures to lower the burden on SMEs and start-ups.";
const C14_BODY =
  "Article 57 — AI regulatory sandboxes: each Member State must ensure that at least one AI regulatory sandbox is established at national level and operational by 2 August 2026. Sandboxes provide a controlled environment that fosters innovation and facilitates the development, training, testing and validation of innovative AI systems for a limited time before placing on the market or putting into service, pursuant to a specific sandbox plan agreed between providers and the competent authority.\n\nArticle 58 — Detailed arrangements: eligibility and selection criteria, application/participation/exit procedures, terms and conditions, rights and obligations of participants. The Commission adopts implementing acts to specify the modalities. Sandboxes shall be free of charge for SMEs and start-ups, without prejudice to exceptional costs that competent authorities may recover in a fair and proportionate manner.\n\nArticle 59 — Further processing of personal data for developing certain AI systems in the public interest in the sandbox: lawful basis for further processing of personal data lawfully collected for other purposes, under listed safeguards (substantial public interest, effective monitoring mechanisms, data minimisation, no transmission outside the sandbox, deletion after end of participation, logs, summary publication).\n\nArticle 60 — Testing of high-risk AI systems in real-world conditions OUTSIDE AI regulatory sandboxes: permitted by providers and prospective providers of high-risk systems listed in Annex III, subject to a real-world testing plan submitted to the market surveillance authority, registration in a specific section of the EU database, informed consent of subjects, right to withdraw, maximum 6 months (extendable by 6), human oversight, reversibility of decisions, insurance coverage.\n\nArticle 61 — Informed consent for participation in real-world testing: clear, concise, intelligible information; explicit, freely given, specific, unambiguous and documented consent; right to withdraw without detriment.\n\nArticle 62 — Measures for providers, in particular SMEs including start-ups: priority access to sandboxes where eligibility criteria are met, awareness-raising activities, dedicated channel for communication, participation in standardisation development, reduced conformity-assessment fees taking into account development stage, size and market demand.\n\nArticle 63 — Derogations for specific operators: micro-enterprises may comply with certain elements of the QMS in a simplified manner, provided they do not have partner or linked enterprises.";

const C15_OVERLAP =
  "Article 63 — Derogations for specific operators: micro-enterprises may comply with certain elements of the QMS in a simplified manner, provided they do not have partner or linked enterprises.";
const C15_SUMMARY =
  "Chapter VII (Arts 64–70) is the governance chapter. It sets up the AI Office inside the Commission, the European AI Board (Member-State representatives), the Advisory Forum (stakeholders) and the Scientific Panel of independent experts, and obliges Member States to designate national competent authorities — including a notifying authority and a market surveillance authority — and a single point of contact.";
const C15_BODY =
  "Article 64 — AI Office: established within the Commission to develop Union expertise and capabilities in the field of AI, contribute to the implementation of Union law on AI, and support the work of the European AI Board.\n\nArticle 65 — European AI Board: composed of one representative per Member State, with the European Data Protection Supervisor as observer. The AI Office attends meetings without taking part in votes. Tasks include contributing to consistent and effective application of the Regulation, coordinating among national competent authorities, harmonising administrative practices, issuing recommendations and opinions on matters related to implementation, and supporting standardisation work.\n\nArticle 66 — Tasks of the Board (details).\n\nArticle 67 — Advisory Forum: provides technical expertise and advises the Board and the Commission; balanced selection including industry (incl. SMEs), start-ups, civil society and academia.\n\nArticle 68 — Scientific Panel of independent experts: supports enforcement activities, contributes to development of tools and methodologies for evaluating GPAI capabilities, advises on systemic-risk classification, alerts the AI Office to possible systemic risks.\n\nArticle 69 — Access to the pool of experts by the Member States.\n\nArticle 70 — Designation of national competent authorities and single point of contact: each Member State designates at least one notifying authority and at least one market surveillance authority as national competent authorities for the purposes of the Regulation, ensures they are provided with adequate technical, financial and human resources, including expertise in AI, data and computing, cybersecurity, fundamental rights, health and safety risks and knowledge of existing standards and legal requirements. Member States designate a market surveillance authority to act as single point of contact for the Regulation.";

const C16_OVERLAP =
  "Article 70 — Member States must designate at least one notifying authority and at least one market surveillance authority as national competent authorities, with adequate resources and expertise in AI, data and computing, cybersecurity, fundamental rights, and health and safety, and designate a single point of contact.";
const C16_SUMMARY =
  "Chapter VIII (Arts 71–73) creates the EU database for high-risk AI systems and sets out post-market monitoring and serious-incident reporting. The database makes the existence and key features of high-risk Annex III systems publicly searchable; the monitoring and reporting duties keep the picture current after deployment.";
const C16_BODY =
  "Article 71 — EU database for high-risk AI systems listed in Annex III: established and maintained by the Commission in collaboration with the Member States. Contains the information registered under Article 49 by providers, by deployers that are public authorities or persons acting on their behalf, and by providers relying on the Art. 6(3) derogation. Personal data only to the extent necessary for the collection and processing of information; database accessible to the public in a user-friendly manner, with information related to law-enforcement, migration and border-control use cases kept in a non-public section accessible only to the Commission and to market surveillance and notifying authorities.\n\nArticle 72 — Post-market monitoring by providers: providers establish and document a post-market monitoring system proportionate to the nature of the AI technologies and the risks of the high-risk system. The system actively and systematically collects, documents and analyses relevant data on the performance of high-risk systems throughout their lifetime, allowing the provider to evaluate continuous compliance with Chapter III §2. Based on a post-market monitoring plan that is part of the technical documentation referred to in Annex IV. The Commission, by implementing act, adopts detailed provisions establishing a template for the plan and the list of elements to be included.\n\nArticle 73 — Reporting of serious incidents: providers of high-risk systems placed on the Union market must report any serious incident to the market surveillance authorities of the Member State where the incident occurred. The report must be made immediately after the provider has established a causal link or the reasonable likelihood of one and, in any event, not later than 15 days after the provider (or, where applicable, the deployer) becomes aware of the serious incident. In case of widespread infringement or serious incident as defined, the period is shorter (2 days for widespread infringement, 10 days for serious incidents resulting in the death of a person). Providers must cooperate with authorities and, where applicable, with the notified body and conduct the necessary investigations.";

const C17_OVERLAP =
  "Article 73 — Reporting of serious incidents: providers of high-risk systems must report any serious incident to market surveillance authorities — 15 days as a default, 10 days for incidents resulting in death, 2 days for widespread infringement — and cooperate on investigations.";
const C17_SUMMARY =
  "Chapter IX (Arts 74–83) is the market-surveillance and enforcement chapter. It plugs the AI Act into Regulation (EU) 2019/1020 on market surveillance, gives authorities access to documentation, source code and training data where needed, sets up the right to lodge complaints, the right to explanation of individual decision-making, and the procedures for handling non-compliant or risky systems including Union-level safeguard procedures.";
const C17_BODY =
  "Article 74 — Market surveillance and control of AI systems in the Union market: Regulation (EU) 2019/1020 applies; market surveillance authorities have all the powers of investigation, enforcement and sanction provided for there, plus AI-specific powers. For high-risk systems referred to in points 1, 6 and 7 of Annex III (biometrics, law enforcement, migration), the EDPS acts as market surveillance authority for Union institutions, bodies, offices and agencies.\n\nArticle 75 — Mutual assistance, market surveillance and control of GPAI: the AI Office acts as market surveillance authority for GPAI models, with mutual assistance from national authorities.\n\nArticle 76 — Supervision of testing in real-world conditions by market surveillance authorities.\n\nArticle 77 — Powers of authorities protecting fundamental rights: national public authorities or bodies which supervise or enforce the respect of obligations under Union law protecting fundamental rights have the power to request and access any documentation created or maintained under the Regulation when access is necessary for fulfilling their mandates.\n\nArticle 78 — Confidentiality (also developed in Chapter X).\n\nArticle 79 — Procedure for AI systems presenting a risk at national level: where the market surveillance authority finds that a high-risk system presents a risk, it carries out an evaluation and may require corrective action, withdrawal or recall within a reasonable period.\n\nArticle 80 — Procedure for systems classified by the provider as not high-risk under the Art. 6(3) derogation.\n\nArticle 81 — Union safeguard procedure where Member States disagree on a measure taken under Article 79.\n\nArticle 82 — Compliant AI systems which present a risk: even where a system is compliant, an authority may require corrective measures if it nonetheless presents a risk to health, safety or fundamental rights.\n\nArticle 83 — Formal non-compliance: distinct, lighter procedure for cases such as missing CE marking, missing declaration of conformity, missing registration.\n\nArticle 85 (placed in this chapter in the consolidated text) — Right to lodge a complaint with a market surveillance authority. Article 86 — Right to explanation of individual decision-making for affected persons subject to a decision taken on the basis of the output of a high-risk system listed in Annex III (with exceptions) producing legal effects or similarly significantly affecting them.";

const C18_OVERLAP =
  "Article 86 — Affected persons subject to a decision taken on the basis of the output of a high-risk Annex III system that produces legal effects or significantly affects them have the right to obtain from the deployer clear and meaningful explanations of the role of the AI system in the decision-making procedure and the main elements of the decision taken.";
const C18_SUMMARY =
  "Chapters X–XI (Arts 84–101 in the consolidated numbering) cover confidentiality of information exchanged between operators and authorities, the penalties regime — administrative fines for prohibited practices, for breaches of high-risk obligations, and for supplying incorrect information — and specific fines for Union institutions, bodies, offices and agencies, plus the regime for GPAI fines administered by the Commission.";
const C18_BODY =
  "Article 78 / 84 — Confidentiality: national competent authorities, notified bodies, the Commission and any other natural or legal person involved in the application of the Regulation respect the confidentiality of information and data obtained in carrying out their tasks and activities, in particular intellectual property rights, confidential business information, trade secrets and the effective implementation of the Regulation. Source code disclosure may only be requested under strict conditions.\n\nArticle 99 — Penalties for natural and legal persons established by Member States: administrative fines for non-compliance with the prohibition of AI practices referred to in Article 5 of up to EUR 35 000 000 or, if the offender is an undertaking, up to 7 % of its total worldwide annual turnover for the preceding financial year, whichever is higher. Non-compliance with most other provisions related to operators or notified bodies (Arts 16, 22, 23, 24, 26, 31, 33(1), 33(3) and (4), 34, 50): up to EUR 15 000 000 or 3 % of worldwide annual turnover, whichever is higher. Supplying incorrect, incomplete or misleading information to notified bodies and national competent authorities: up to EUR 7 500 000 or 1 % of worldwide annual turnover, whichever is higher. For SMEs including start-ups, each fine refers to whichever of the two amounts is LOWER.\n\nArticle 100 — Administrative fines on Union institutions, bodies, offices and agencies imposed by the EDPS: up to EUR 1 500 000 for prohibited practices and EUR 750 000 for other infringements.\n\nArticle 101 — Fines for providers of general-purpose AI models: the Commission may impose fines on providers of GPAI models not exceeding 3 % of their total worldwide annual turnover in the preceding financial year or EUR 15 000 000, whichever is higher, for intentional or negligent infringements (including failure to comply with Arts 53 or 55, failure to provide requested information, or failure to make the model available for evaluation).";

const C19_OVERLAP =
  "Article 101 — The Commission may impose fines on providers of GPAI models up to 3 % of total worldwide annual turnover or EUR 15 000 000, whichever is higher, for intentional or negligent infringements of GPAI obligations, failure to provide information, or failure to make the model available for evaluation.";
const C19_SUMMARY =
  "Chapter XII (Arts 97–113 in the consolidated numbering) is the delegated- and implementing-acts chapter. It defines how the Commission updates the annexes (high-risk list, GPAI thresholds, technical documentation templates), the exercise of delegation, urgency procedure, committee procedure for implementing acts, and the role of the Board in opinions on these acts.";
const C19_BODY =
  "Article 97 — Exercise of the delegation: the power to adopt delegated acts is conferred on the Commission subject to the conditions laid down in this Article. The delegation is conferred for a period of five years from 1 August 2024, tacitly extendable for periods of an identical duration unless the European Parliament or the Council opposes it. Either institution may revoke the delegation at any time. Delegated acts enter into force only if no objection has been expressed by the European Parliament or the Council within a period of three months, extendable by three months at their initiative.\n\nArticle 98 — Committee procedure for implementing acts: the Commission is assisted by a committee within the meaning of Regulation (EU) No 182/2011. Examination procedure applies for most implementing acts under the Regulation, including those adopted under Articles 41 (common specifications), 47 (declaration of conformity templates) and the post-market monitoring template referred to in Article 72.\n\nDelegated acts under the Regulation cover, among other things: amendments to Annex I (Union harmonisation legislation triggering the safety-component path), Annex III (high-risk use cases — addition, modification, removal under Art. 7), Annex IV (technical documentation content), Annex VI and VII (conformity assessment procedures), thresholds and criteria for GPAI systemic risk in Annex XIII, and the conditions for the derogation in Article 6(3).";

const C20_OVERLAP =
  "Delegated acts under the Regulation cover amendments to Annex I (sectoral product-safety legislation), Annex III (high-risk use cases), Annex IV (technical documentation), Annexes VI and VII (conformity assessment), and the GPAI systemic-risk thresholds in Annex XIII.";
const C20_SUMMARY =
  "Chapter XIII (Arts 110–113 in the consolidated numbering) contains the final provisions: amendments to other Union acts to align them with the AI Act, evaluation and review clauses, entry into force, and the staggered dates of application that make different parts of the Act binding at different points in time.";
const C20_BODY =
  "Article 102 et seq. — Amendments to other Union acts (lex specialis alignment) to integrate the AI Act into existing product-safety, transport, civil-aviation, marine-equipment, automotive, agricultural-vehicle and other sectoral regimes listed in Annex I, ensuring no double-regulation and that the AI-specific requirements are checked within the existing sectoral conformity assessment where possible.\n\nArticle 112 — Evaluation and review: by 2 August 2029 and every four years thereafter, the Commission evaluates and reports to the European Parliament and the Council on the application of the Regulation; assesses, in particular, the need for amendment of the list in Annex III, the effectiveness of supervision and governance, progress on standardisation deliverables, the impact on SMEs, the status of penalties, the application of GPAI rules and the AI literacy obligation.\n\nArticle 113 — Entry into force and application: the Regulation enters into force on the twentieth day following its publication in the Official Journal (i.e. 1 August 2024) and applies from 2 August 2026, with the following exceptions: Chapter I (general provisions) and Chapter II (prohibited AI practices) apply from 2 FEBRUARY 2025; Chapter III §4 (notifying authorities and notified bodies), Chapter V (GPAI models), Chapter VII (governance), Chapter XII (delegated and implementing acts) and Article 78 apply from 2 AUGUST 2025; Article 6(1) and the corresponding obligations apply from 2 AUGUST 2027 for high-risk systems that are safety components of products covered by Annex I.";

const C21_OVERLAP =
  "Article 113 — Staggered application: prohibitions apply from 2 February 2025; GPAI rules and governance from 2 August 2025; general application from 2 August 2026; Article 6(1) safety-component path obligations from 2 August 2027.";
const C21_SUMMARY =
  "Annex I lists the Union harmonisation legislation that triggers the safety-component path to high-risk under Article 6(1). It is the operative reference for whether a regulated product (machinery, toys, lifts, radio equipment, in-vitro diagnostics, etc.) that embeds AI as a safety component is automatically high-risk under the AI Act.";
const C21_BODY =
  "Annex I — Section A: Union harmonisation legislation based on the New Legislative Framework, including: Directive 2006/42/EC and Regulation (EU) 2023/1230 on machinery; Directive 2009/48/EC on toys; Directive 2013/53/EU on recreational craft and personal watercraft; Directive 2014/33/EU on lifts; Directive 2014/34/EU on equipment for use in potentially explosive atmospheres (ATEX); Directive 2014/53/EU on radio equipment (RED); Directive 2014/68/EU on pressure equipment; Regulation (EU) 2016/424 on cableway installations; Regulation (EU) 2016/425 on personal protective equipment; Regulation (EU) 2016/426 on gas appliances; Regulation (EU) 2017/745 on medical devices; Regulation (EU) 2017/746 on in-vitro diagnostic medical devices.\n\nAnnex I — Section B: other Union harmonisation legislation: Regulation (EC) No 300/2008 on aviation security; Regulation (EU) No 168/2013 and 167/2013 on two- or three-wheel and agricultural vehicles; Directive 2014/90/EU on marine equipment; Directive (EU) 2016/797 on interoperability of the rail system; Regulation (EU) 2018/858 on motor vehicles and trailers; Regulation (EU) 2019/2144 on type-approval of motor vehicles with regard to general safety; Regulation (EU) 2018/1139 on civil aviation.\n\nOperative effect: where an AI system is a SAFETY COMPONENT of a product covered by these acts, OR is itself such a product, AND that product is required to undergo a THIRD-PARTY conformity assessment under the listed act, it is high-risk under Article 6(1). The AI-Act requirements are integrated into the existing sectoral conformity assessment to avoid duplication.\n\n(Note on numbering: some Member-State materials still refer to an earlier 'Annex I — definition / applicable techniques'. The final adopted text of Regulation (EU) 2024/1689 does NOT contain an Annex on AI techniques; that earlier draft annex was deleted in the trilogue and replaced by the technology-neutral Art. 3(1) definition supplemented by the Commission Guidelines on the definition of an AI system (Feb 2025).)";

const C22_OVERLAP =
  "Operative effect of Annex I: where an AI system is a safety component of, or itself, a product covered by listed Union harmonisation legislation requiring third-party conformity assessment, it is high-risk under Article 6(1).";
const C22_SUMMARY =
  "Annex II lists the criminal offences relevant to the narrow Article 5(1)(h) exception for real-time RBI. Annex III enumerates the eight high-risk use-case areas referenced by Article 6(2). Annex IV sets the minimum content of the technical documentation that every high-risk provider must prepare under Article 11.";
const C22_BODY =
  "Annex II — List of criminal offences referred to in Article 5(1)(h)(iii): the narrow exception allowing real-time RBI in publicly accessible spaces for law enforcement may only be invoked for serious offences such as terrorism, trafficking in human beings, sexual exploitation of children and child sexual abuse material, illicit trafficking in narcotic drugs and psychotropic substances, illicit trafficking in weapons/munitions/explosives, murder, grievous bodily injury, illicit trade in human organs and tissue, illicit trafficking in nuclear or radioactive materials, kidnapping/illegal restraint/hostage-taking, crimes within the jurisdiction of the International Criminal Court, unlawful seizure of aircraft/ships, rape, environmental crime, organised or armed robbery, sabotage, participation in a criminal organisation involved in the foregoing offences.\n\nAnnex III — High-risk AI systems referred to in Article 6(2):\n1. Biometrics, insofar as their use is permitted under relevant Union or national law — (a) remote biometric identification systems, excluding biometric verification confirming a person is who they claim to be; (b) biometric categorisation according to sensitive or protected attributes, based on inference of those attributes; (c) emotion recognition.\n2. Critical infrastructure — safety components in the management and operation of critical digital infrastructure, road traffic, water/gas/heating/electricity supply.\n3. Education and vocational training — admission/assignment, evaluation of learning outcomes, assessment of appropriate level of education, monitoring/detection of prohibited behaviour during tests.\n4. Employment, workers management and access to self-employment — recruitment/selection (advertising targeting, screening/filtering of applications, evaluating candidates), decisions affecting terms of work-related relationships, promotion/termination, task allocation based on individual behaviour or personal traits, monitoring and evaluating performance/behaviour.\n5. Access to essential private and public services and benefits — public assistance evaluation/eligibility, creditworthiness assessment / credit scoring (excluding detection of financial fraud), risk assessment and pricing for life and health insurance, dispatching of emergency first-response services / triage.\n6. Law enforcement — risk assessment of natural persons, polygraphs / detection of emotional state in support of investigations, evaluation of reliability of evidence, profiling, predictive analytics in support of investigations.\n7. Migration, asylum and border control — polygraphs, risk assessment, examination of applications for asylum/visa/residence permits, detection/recognition/identification (other than verification of travel documents).\n8. Administration of justice and democratic processes — assisting a judicial authority in researching and interpreting facts and law and in applying the law, and influencing the outcome of elections or referenda or voting behaviour (excluding output that is not directed at natural persons such as organisational/logistical tools).\n\nAnnex IV — Technical documentation referred to in Article 11(1): general description of the AI system (intended purpose, name of provider, version, interaction with hardware/software, instructions, deployment forms); detailed description of the elements and the development process (methods/steps performed, design specifications, system architecture, datasets used and characteristics, human oversight measures, validation and testing procedures); detailed information on monitoring, functioning and control; description of the appropriateness of the performance metrics; description of the risk management system pursuant to Article 9; description of relevant changes made through the lifecycle; list of harmonised standards applied or other relevant standards / common specifications; copy of the EU declaration of conformity; description of the system in place to evaluate post-market performance, including the post-market monitoring plan.";

const C23_OVERLAP =
  "Annex IV — Technical documentation: general description and intended purpose, development process and architecture, datasets and their characteristics, human oversight, validation/testing, performance metrics, risk management (Art. 9), lifecycle changes, standards applied, EU declaration of conformity, post-market monitoring plan.";
const C23_SUMMARY =
  "Annex V is the template for the EU declaration of conformity. Annex VI is the internal-control conformity-assessment procedure (Module A-equivalent). Annex VII is the conformity assessment based on assessment of the quality management system and assessment of the technical documentation by a notified body (Module H-equivalent). Annex VIII lists the information to be submitted upon registration of high-risk systems in the EU database.";
const C23_BODY =
  "Annex V — Content of the EU declaration of conformity: name and type of the AI system and any additional unambiguous reference allowing its identification and traceability; name and address of the provider and, where applicable, of the authorised representative; statement that the declaration is issued under the sole responsibility of the provider; statement that the AI system is in conformity with the AI Regulation and, where applicable, with other relevant Union law; where the system involves the processing of personal data, a statement of conformity with the GDPR/LED; references to relevant harmonised standards or other common specifications used; where applicable, name and identification number of the notified body, description of the conformity assessment procedure performed, identification of the certificate issued; place and date of issue, name and function of signatory.\n\nAnnex VI — Conformity assessment procedure based on INTERNAL CONTROL: the provider verifies that the established quality management system complies with Article 17; examines the technical documentation to assess compliance with the requirements set out in Chapter III §2; verifies that the design and development process and post-market monitoring are consistent with the documentation.\n\nAnnex VII — Conformity assessment based on assessment of the QUALITY MANAGEMENT SYSTEM and assessment of the TECHNICAL DOCUMENTATION: the notified body assesses the QMS under Article 17 to determine whether it satisfies the requirements; carries out a surveillance to ensure that the provider maintains the approved QMS; assesses the technical documentation to verify the ability of the AI system to comply with the requirements; issues an EU technical documentation assessment certificate. Substantial changes require approval by the notified body.\n\nAnnex VIII — Information to be submitted upon the registration of high-risk AI systems in accordance with Article 49: Section A (information for providers) — name, address, contact details of the provider and authorised representative; trade name and additional unambiguous reference; intended purpose; status of the AI system (on the market, in service, no longer placed on market/in service, recalled); type, number and expiry date of the certificate issued by the notified body and the name/identification number of that notified body; Member States in which the AI system is or has been placed on the market; copy of the EU declaration of conformity; electronic instructions for use; URL for additional information. Section B (information for public-authority deployers) and Section C (registration of providers and Annex III systems considered not high-risk under Art. 6(3)) follow similar logic.";

const C24_OVERLAP =
  "Annex VIII — Registration in the EU database: providers register identity, intended purpose, status, notified-body certificate, Member States of placing on the market, EU declaration of conformity and electronic instructions; public-authority deployers and providers relying on the Art. 6(3) derogation also register, in dedicated sections.";
const C24_SUMMARY =
  "Annexes IX–XIII complete the technical scaffolding. Annex IX deals with the Union information system for high-risk AI in the law-enforcement/migration area. Annexes X–XII govern GPAI documentation. Annex XIII fixes the criteria the Commission uses to designate GPAI models with systemic risk beyond the FLOPs threshold.";
const C24_BODY =
  "Annex IX — Information to be submitted upon registration of high-risk AI systems listed in Annex III(1), (6) and (7) (biometrics, law enforcement, migration/asylum/border control): mirrors Annex VIII but stored in the non-public, restricted section of the EU database accessible only to the Commission and to market surveillance and notifying authorities, given the sensitivity of those use cases.\n\nAnnex X — Union legislative acts on large-scale IT systems in the area of freedom, security and justice (interoperability with Schengen, VIS, ETIAS, EES, etc.) — coordination clauses ensuring AI components integrated into those systems are subject to the AI Regulation alongside the underlying legal bases.\n\nAnnex XI — Technical documentation referred to in Article 53(1)(a) for GPAI providers: general description of the model (tasks, type and nature of AI systems it can be integrated into, acceptable use policies, release date and methods of distribution, architecture and number of parameters, modalities and format of inputs and outputs, licence); detailed description of the elements of the model and the development process (technical means required to integrate the model, design specifications, training methodologies and techniques, key design choices including rationale and assumptions, data used for training, testing and validation including type/provenance and curation methodologies, computational resources used, known or estimated energy consumption); additional information for downstream providers as set out in Annex XII.\n\nAnnex XII — Transparency information referred to in Article 53(1)(b) for downstream providers integrating the GPAI model: tasks the model is intended to perform and the type and nature of AI systems in which it can be integrated; acceptable use policies; date of release and methods of distribution; how the model interacts or can be used to interact with hardware or software not part of the model itself; versions of relevant software; architecture and number of parameters; modality and format of inputs and outputs; licence.\n\nAnnex XIII — Criteria for the designation of GPAI models with SYSTEMIC RISK referred to in Article 51: number of parameters of the model; quality or size of the dataset (e.g. measured through tokens); amount of computation used for training (measured in FLOPs, or estimated by a combination of other variables such as training cost, training time, energy consumption); input and output modalities of the model (e.g. text-to-text, text-to-image, multi-modality), and the state-of-the-art thresholds for determining high-impact capabilities for each modality; benchmarks and evaluations of capabilities; whether the model has a high impact on the internal market because of its REACH (presumed when made available to at least 10 000 registered business users established in the Union); number of registered end-users.";

export const REGULATORY_CORPUS: CorpusChunk[] = [
  {
    id: "recitals-1-45",
    chunk_id: 1,
    source: "legislation",
    title: "Recitals 1–45 — Background and scope rationale",
    citation: "Regulation (EU) 2024/1689, Recitals 1–45",
    chapter: "Preamble",
    article_range: "Recitals 1–45",
    section_title: "Background, fundamental rights, scope, exclusions, interplay with other Union law",
    topic_tags: ["recitals", "scope", "fundamental-rights", "gdpr", "sectoral-law", "exclusions"],
    tags: ["recitals", "scope", "fundamental-rights", "gdpr"],
    summary: C1_SUMMARY,
    overlap_with_prior: C1_OVERLAP,
    text: compose(C1_OVERLAP, C1_SUMMARY, C1_BODY),
  },
  {
    id: "recitals-46-100",
    chunk_id: 2,
    source: "legislation",
    title: "Recitals 46–100 — Risk framework rationale",
    citation: "Regulation (EU) 2024/1689, Recitals 46–100",
    chapter: "Preamble",
    article_range: "Recitals 46–100",
    section_title: "Rationale for prohibitions, high-risk classification, substantive requirements, conformity assessment",
    topic_tags: ["recitals", "prohibited", "high-risk", "requirements", "conformity"],
    tags: ["recitals", "prohibited", "high-risk", "requirements"],
    summary: C2_SUMMARY,
    overlap_with_prior: C2_OVERLAP,
    text: compose(C2_OVERLAP, C2_SUMMARY, C2_BODY),
  },
  {
    id: "recitals-101-180",
    chunk_id: 3,
    source: "legislation",
    title: "Recitals 101–180 — Governance and enforcement rationale",
    citation: "Regulation (EU) 2024/1689, Recitals 101–180",
    chapter: "Preamble",
    article_range: "Recitals 101–180",
    section_title: "Transparency, GPAI, sandboxes, governance, EU database, market surveillance, penalties, entry into force",
    topic_tags: ["recitals", "transparency", "gpai", "governance", "penalties", "entry-into-force"],
    tags: ["recitals", "transparency", "gpai", "governance", "penalties"],
    summary: C3_SUMMARY,
    overlap_with_prior: C3_OVERLAP,
    text: compose(C3_OVERLAP, C3_SUMMARY, C3_BODY),
  },
  {
    id: "chapter-i-arts-1-4",
    chunk_id: 4,
    source: "legislation",
    title: "Chapter I — General provisions and definitions",
    citation: "Regulation (EU) 2024/1689, Chapter I (Arts 1–4)",
    chapter: "Chapter I",
    article_range: "Arts 1–4",
    section_title: "Subject matter, scope, definitions, AI literacy",
    topic_tags: ["definitions", "scope", "ai-literacy", "provider", "deployer"],
    tags: ["definition", "scope", "roles", "ai-literacy"],
    summary: C4_SUMMARY,
    overlap_with_prior: C4_OVERLAP,
    text: compose(C4_OVERLAP, C4_SUMMARY, C4_BODY),
  },
  {
    id: "chapter-ii-art-5",
    chunk_id: 5,
    source: "legislation",
    title: "Chapter II — Prohibited AI practices",
    citation: "Regulation (EU) 2024/1689, Chapter II (Art. 5)",
    chapter: "Chapter II",
    article_range: "Art. 5",
    section_title: "Prohibited AI practices",
    topic_tags: ["prohibited", "biometrics", "emotion-recognition", "rbi", "social-scoring", "workplace"],
    tags: ["prohibited", "biometrics", "emotion-recognition", "rbi", "workplace"],
    summary: C5_SUMMARY,
    overlap_with_prior: C5_OVERLAP,
    text: compose(C5_OVERLAP, C5_SUMMARY, C5_BODY),
  },
  {
    id: "chapter-iii-s1-arts-6-7",
    chunk_id: 6,
    source: "legislation",
    title: "Chapter III §1 — High-risk AI classification",
    citation: "Regulation (EU) 2024/1689, Chapter III §1 (Arts 6–7) + Annex III",
    chapter: "Chapter III §1",
    article_range: "Arts 6–7 + Annex III",
    section_title: "Classification rules for high-risk AI systems",
    topic_tags: ["high-risk", "annex-iii", "classification", "derogation", "safety-component"],
    tags: ["high-risk", "annex-iii", "classification"],
    summary: C6_SUMMARY,
    overlap_with_prior: C6_OVERLAP,
    text: compose(C6_OVERLAP, C6_SUMMARY, C6_BODY),
  },
  {
    id: "chapter-iii-s2-arts-8-15",
    chunk_id: 7,
    source: "legislation",
    title: "Chapter III §2 — Requirements for high-risk AI systems",
    citation: "Regulation (EU) 2024/1689, Chapter III §2 (Arts 8–15)",
    chapter: "Chapter III §2",
    article_range: "Arts 8–15",
    section_title: "Risk management, data governance, documentation, logging, transparency to deployers, human oversight, accuracy/robustness/cybersecurity",
    topic_tags: ["high-risk", "risk-management", "data-governance", "human-oversight", "robustness", "cybersecurity"],
    tags: ["high-risk", "requirements", "human-oversight", "data-governance"],
    summary: C7_SUMMARY,
    overlap_with_prior: C7_OVERLAP,
    text: compose(C7_OVERLAP, C7_SUMMARY, C7_BODY),
  },
  {
    id: "chapter-iii-s3-arts-16-27",
    chunk_id: 8,
    source: "legislation",
    title: "Chapter III §3 — Obligations of providers and deployers",
    citation: "Regulation (EU) 2024/1689, Chapter III §3 (Arts 16–27)",
    chapter: "Chapter III §3",
    article_range: "Arts 16–27",
    section_title: "Provider, importer, distributor, authorised-representative, deployer obligations; value-chain rules; FRIA",
    topic_tags: ["provider", "deployer", "importer", "distributor", "fria", "value-chain"],
    tags: ["provider", "deployer", "value-chain", "fria"],
    summary: C8_SUMMARY,
    overlap_with_prior: C8_OVERLAP,
    text: compose(C8_OVERLAP, C8_SUMMARY, C8_BODY),
  },
  {
    id: "chapter-iii-s4-6-arts-28-39",
    chunk_id: 9,
    source: "legislation",
    title: "Chapter III §§4–6 — Notifying authorities and notified bodies",
    citation: "Regulation (EU) 2024/1689, Chapter III §§4–6 (Arts 28–39)",
    chapter: "Chapter III §§4–6",
    article_range: "Arts 28–39",
    section_title: "Designation, notification, requirements and monitoring of notified bodies",
    topic_tags: ["notified-bodies", "notifying-authorities", "accreditation"],
    tags: ["notified-bodies", "notifying-authorities"],
    summary: C9_SUMMARY,
    overlap_with_prior: C9_OVERLAP,
    text: compose(C9_OVERLAP, C9_SUMMARY, C9_BODY),
  },
  {
    id: "chapter-iii-s7-arts-40-46",
    chunk_id: 10,
    source: "legislation",
    title: "Chapter III §7 — Conformity assessment procedures",
    citation: "Regulation (EU) 2024/1689, Chapter III §7 (Arts 40–46)",
    chapter: "Chapter III §7",
    article_range: "Arts 40–46",
    section_title: "Harmonised standards, common specifications, presumption of conformity, conformity assessment, certificates, emergency derogations",
    topic_tags: ["conformity-assessment", "harmonised-standards", "ce-marking", "derogation"],
    tags: ["conformity", "standards", "ce-marking"],
    summary: C10_SUMMARY,
    overlap_with_prior: C10_OVERLAP,
    text: compose(C10_OVERLAP, C10_SUMMARY, C10_BODY),
  },
  {
    id: "chapter-iii-s8-9-arts-47-51",
    chunk_id: 11,
    source: "legislation",
    title: "Chapter III §§8–9 — Registration and post-market hooks",
    citation: "Regulation (EU) 2024/1689, Chapter III §§8–9 (Arts 47–51)",
    chapter: "Chapter III §§8–9",
    article_range: "Arts 47–51",
    section_title: "EU declaration of conformity, CE marking, registration in EU database",
    topic_tags: ["declaration-of-conformity", "ce-marking", "eu-database", "registration"],
    tags: ["declaration", "ce-marking", "eu-database", "registration"],
    summary: C11_SUMMARY,
    overlap_with_prior: C11_OVERLAP,
    text: compose(C11_OVERLAP, C11_SUMMARY, C11_BODY),
  },
  {
    id: "chapter-iv-art-50",
    chunk_id: 12,
    source: "legislation",
    title: "Chapter IV — Transparency obligations for certain AI systems",
    citation: "Regulation (EU) 2024/1689, Chapter IV (Art. 50)",
    chapter: "Chapter IV",
    article_range: "Art. 50 (and adjacent Art. 51 numbering)",
    section_title: "Transparency: chatbots, synthetic content marking, emotion/biometric-categorisation disclosure, deep-fakes, AI-generated text on public-interest matters",
    topic_tags: ["transparency", "art-50", "deepfake", "labelling", "gpai-content"],
    tags: ["transparency", "labelling", "deepfake", "gpai-content"],
    summary: C12_SUMMARY,
    overlap_with_prior: C12_OVERLAP,
    text: compose(C12_OVERLAP, C12_SUMMARY, C12_BODY),
  },
  {
    id: "chapter-v-arts-51-56",
    chunk_id: 13,
    source: "legislation",
    title: "Chapter V — General-purpose AI models (GPAI)",
    citation: "Regulation (EU) 2024/1689, Chapter V (Arts 51–56)",
    chapter: "Chapter V",
    article_range: "Arts 51–56",
    section_title: "GPAI classification, systemic-risk threshold (10^25 FLOPs), Art. 53 baseline obligations, Art. 55 systemic-risk obligations, codes of practice",
    topic_tags: ["gpai", "systemic-risk", "art-53", "art-55", "code-of-practice", "copyright"],
    tags: ["gpai", "systemic-risk", "code-of-practice"],
    summary: C13_SUMMARY,
    overlap_with_prior: C13_OVERLAP,
    text: compose(C13_OVERLAP, C13_SUMMARY, C13_BODY),
  },
  {
    id: "chapter-vi-arts-57-63",
    chunk_id: 14,
    source: "legislation",
    title: "Chapter VI — AI regulatory sandboxes",
    citation: "Regulation (EU) 2024/1689, Chapter VI (Arts 57–63)",
    chapter: "Chapter VI",
    article_range: "Arts 57–63",
    section_title: "Sandboxes, real-world testing, SME/start-up measures, micro-enterprise derogations",
    topic_tags: ["sandbox", "real-world-testing", "sme", "innovation"],
    tags: ["sandbox", "innovation", "sme"],
    summary: C14_SUMMARY,
    overlap_with_prior: C14_OVERLAP,
    text: compose(C14_OVERLAP, C14_SUMMARY, C14_BODY),
  },
  {
    id: "chapter-vii-arts-64-70",
    chunk_id: 15,
    source: "legislation",
    title: "Chapter VII — Governance: AI Office and national authorities",
    citation: "Regulation (EU) 2024/1689, Chapter VII (Arts 64–70)",
    chapter: "Chapter VII",
    article_range: "Arts 64–70",
    section_title: "AI Office, European AI Board, Advisory Forum, Scientific Panel, national competent authorities, single point of contact",
    topic_tags: ["ai-office", "ai-board", "scientific-panel", "national-authorities", "governance"],
    tags: ["governance", "ai-office", "ai-board"],
    summary: C15_SUMMARY,
    overlap_with_prior: C15_OVERLAP,
    text: compose(C15_OVERLAP, C15_SUMMARY, C15_BODY),
  },
  {
    id: "chapter-viii-arts-71-73",
    chunk_id: 16,
    source: "legislation",
    title: "Chapter VIII — EU database, post-market monitoring, serious-incident reporting",
    citation: "Regulation (EU) 2024/1689, Chapter VIII (Arts 71–73)",
    chapter: "Chapter VIII",
    article_range: "Arts 71–73",
    section_title: "EU database for high-risk AI, post-market monitoring, serious-incident reporting",
    topic_tags: ["eu-database", "post-market", "serious-incident", "registration"],
    tags: ["eu-database", "post-market", "serious-incident"],
    summary: C16_SUMMARY,
    overlap_with_prior: C16_OVERLAP,
    text: compose(C16_OVERLAP, C16_SUMMARY, C16_BODY),
  },
  {
    id: "chapter-ix-arts-74-83",
    chunk_id: 17,
    source: "legislation",
    title: "Chapter IX — Market surveillance and enforcement",
    citation: "Regulation (EU) 2024/1689, Chapter IX (Arts 74–86)",
    chapter: "Chapter IX",
    article_range: "Arts 74–86",
    section_title: "Market surveillance, fundamental-rights authority access, national risk procedure, Union safeguard procedure, complaints, right to explanation",
    topic_tags: ["market-surveillance", "enforcement", "complaints", "right-to-explanation", "fundamental-rights"],
    tags: ["market-surveillance", "enforcement", "complaints", "right-to-explanation"],
    summary: C17_SUMMARY,
    overlap_with_prior: C17_OVERLAP,
    text: compose(C17_OVERLAP, C17_SUMMARY, C17_BODY),
  },
  {
    id: "chapter-x-xi-arts-84-101",
    chunk_id: 18,
    source: "legislation",
    title: "Chapters X–XI — Confidentiality, penalties and GPAI fines",
    citation: "Regulation (EU) 2024/1689, Chapters X–XI (Arts 78/84 and 99–101)",
    chapter: "Chapters X–XI",
    article_range: "Arts 78, 84, 99–101",
    section_title: "Confidentiality, administrative fines (Art. 5: up to EUR 35M / 7%; most others: EUR 15M / 3%; info: EUR 7.5M / 1%), EDPS fines, GPAI fines",
    topic_tags: ["confidentiality", "penalties", "fines", "edps", "gpai-fines"],
    tags: ["penalties", "fines", "confidentiality"],
    summary: C18_SUMMARY,
    overlap_with_prior: C18_OVERLAP,
    text: compose(C18_OVERLAP, C18_SUMMARY, C18_BODY),
  },
  {
    id: "chapter-xii-arts-97-113",
    chunk_id: 19,
    source: "legislation",
    title: "Chapter XII — Delegated and implementing acts",
    citation: "Regulation (EU) 2024/1689, Chapter XII (Arts 97–98)",
    chapter: "Chapter XII",
    article_range: "Arts 97–98 (and related)",
    section_title: "Delegation of powers, committee procedure, scope of delegated acts amending Annexes I, III, IV, VI, VII, XIII",
    topic_tags: ["delegated-acts", "implementing-acts", "comitology", "annexes"],
    tags: ["delegated-acts", "implementing-acts"],
    summary: C19_SUMMARY,
    overlap_with_prior: C19_OVERLAP,
    text: compose(C19_OVERLAP, C19_SUMMARY, C19_BODY),
  },
  {
    id: "chapter-xiii-arts-110-113",
    chunk_id: 20,
    source: "legislation",
    title: "Chapter XIII — Final provisions and amendments",
    citation: "Regulation (EU) 2024/1689, Chapter XIII (Arts 102–113)",
    chapter: "Chapter XIII",
    article_range: "Arts 102–113",
    section_title: "Amendments to sectoral acts, evaluation and review, entry into force, staggered dates of application",
    topic_tags: ["final-provisions", "amendments", "entry-into-force", "dates-of-application"],
    tags: ["entry-into-force", "amendments", "review"],
    summary: C20_SUMMARY,
    overlap_with_prior: C20_OVERLAP,
    text: compose(C20_OVERLAP, C20_SUMMARY, C20_BODY),
  },
  {
    id: "annex-i",
    chunk_id: 21,
    source: "legislation",
    title: "Annex I — Union harmonisation legislation (safety-component path)",
    citation: "Regulation (EU) 2024/1689, Annex I (Sections A & B)",
    chapter: "Annex I",
    article_range: "Annex I",
    section_title: "Union harmonisation legislation triggering Art. 6(1) safety-component high-risk path",
    topic_tags: ["annex-i", "sectoral-legislation", "safety-component", "machinery", "medical-devices", "automotive"],
    tags: ["annex-i", "safety-component", "sectoral-law"],
    summary: C21_SUMMARY,
    overlap_with_prior: C21_OVERLAP,
    text: compose(C21_OVERLAP, C21_SUMMARY, C21_BODY),
  },
  {
    id: "annex-ii-iii-iv",
    chunk_id: 22,
    source: "legislation",
    title: "Annexes II–IV — Offences list, high-risk list, technical documentation",
    citation: "Regulation (EU) 2024/1689, Annexes II, III, IV",
    chapter: "Annexes II–IV",
    article_range: "Annexes II–IV",
    section_title: "Art. 5(1)(h) offences (Annex II), high-risk Annex III categories, Annex IV technical documentation content",
    topic_tags: ["annex-ii", "annex-iii", "annex-iv", "high-risk", "technical-documentation"],
    tags: ["annex-iii", "annex-iv", "high-risk", "technical-documentation"],
    summary: C22_SUMMARY,
    overlap_with_prior: C22_OVERLAP,
    text: compose(C22_OVERLAP, C22_SUMMARY, C22_BODY),
  },
  {
    id: "annex-v-vi-vii-viii",
    chunk_id: 23,
    source: "legislation",
    title: "Annexes V–VIII — Declaration of conformity, conformity assessment, registration data",
    citation: "Regulation (EU) 2024/1689, Annexes V, VI, VII, VIII",
    chapter: "Annexes V–VIII",
    article_range: "Annexes V–VIII",
    section_title: "EU declaration of conformity (V), internal-control conformity assessment (VI), QMS + technical documentation assessment (VII), EU database registration data (VIII)",
    topic_tags: ["annex-v", "annex-vi", "annex-vii", "annex-viii", "conformity-assessment", "qms", "registration"],
    tags: ["declaration", "conformity", "qms", "registration"],
    summary: C23_SUMMARY,
    overlap_with_prior: C23_OVERLAP,
    text: compose(C23_OVERLAP, C23_SUMMARY, C23_BODY),
  },
  {
    id: "annex-ix-x-xi-xii-xiii",
    chunk_id: 24,
    source: "legislation",
    title: "Annexes IX–XIII — Restricted registration, large-scale IT systems, GPAI documentation, systemic-risk criteria",
    citation: "Regulation (EU) 2024/1689, Annexes IX, X, XI, XII, XIII",
    chapter: "Annexes IX–XIII",
    article_range: "Annexes IX–XIII",
    section_title: "Restricted registration for biometrics/LE/migration (IX), interoperability with large-scale IT systems (X), GPAI technical documentation (XI), GPAI downstream-provider information (XII), GPAI systemic-risk criteria (XIII)",
    topic_tags: ["annex-ix", "annex-xi", "annex-xii", "annex-xiii", "gpai", "systemic-risk", "downstream-providers"],
    tags: ["annex-xi", "annex-xii", "annex-xiii", "gpai", "systemic-risk"],
    summary: C24_SUMMARY,
    overlap_with_prior: C24_OVERLAP,
    text: compose(C24_OVERLAP, C24_SUMMARY, C24_BODY),
  },
];

/** Convenience: ordered list of chunk titles for UI / debug views. */
export const CORPUS_CHUNK_INDEX: ReadonlyArray<{
  chunk_id: number;
  id: string;
  title: string;
  chapter: string;
  article_range: string;
}> = REGULATORY_CORPUS.map((c) => ({
  chunk_id: c.chunk_id,
  id: c.id,
  title: c.title,
  chapter: c.chapter,
  article_range: c.article_range,
}));

export const SECTION_TITLES = [
  "1. Use case summary",
  "2. AI system definition assessment",
  "3. Risk classification",
  "4. Prohibited practice screen",
  "5. Transparency & GPAI obligations",
  "6. Role determination and next steps",
] as const;
