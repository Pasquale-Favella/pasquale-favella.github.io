import { z } from "zod";
import { siteConfig } from "@/config/site";

/** The first day of Pasquale's software career, used to keep the years of experience current. */
const careerStart = new Date(Date.UTC(2019, 8, 16));

export function yearsOfExperience(now = new Date()) {
  const years = now.getUTCFullYear() - careerStart.getUTCFullYear();
  const anniversary = new Date(Date.UTC(now.getUTCFullYear(), careerStart.getUTCMonth(), careerStart.getUTCDate()));
  return now < anniversary ? years - 1 : years;
}

export type AssistantModelOption = {
  id: string;
  label: string;
  summary: string;
  /** The model on the Hugging Face Hub. Without a path, LiteRT-LM picks the repo's web file (`-gpu.litertlm`). */
  source: `hf://${string}/${string}`;
  /** Download size, shown before the first download. */
  size: string;
  /** Thinks before answering. Shown folded in the reply's Chain of Thought. */
  reasoning: boolean;
};

/**
 * Gemma 4 from litert-community, run by Google's LiteRT-LM WebGPU runtime in a worker. These are
 * the models Google publishes for the web: the `-gpu.litertlm` files are "specially optimized for
 * Web because of its unique memory constraints" and support up to 128K tokens. Both are Apache-2.0,
 * speak 140+ languages, think natively and call functions natively.
 *
 * Google's WebGPU figures (MacBook Pro M4 Max):
 * - E2B (default): 2.34 GB, 73 tokens/s decode, ~1.8 GB of memory. MMLU-Pro 60.0, MMMLU 67.4.
 * - E4B: 3.31 GB, 44 tokens/s decode, ~3.3 GB of memory. MMLU-Pro 69.4, MMMLU 76.6, Tau2 42.2.
 */
export const assistantModels = [
  {
    id: "gemma-4-e2b",
    label: "Gemma 4 · E2B",
    summary: "Fast",
    source: "hf://litert-community/gemma-4-E2B-it-litert-lm",
    size: "≈2.3 GB",
    reasoning: true,
  },
  {
    id: "gemma-4-e4b",
    label: "Gemma 4 · E4B",
    summary: "Sharper answers",
    source: "hf://litert-community/gemma-4-E4B-it-litert-lm",
    size: "≈3.3 GB",
    reasoning: true,
  },
] as const satisfies readonly AssistantModelOption[];

const [defaultModel, ...otherModels] = assistantModels;

/** The ids of the models on offer. Strict: the stored preference falls back to the default when invalid. */
export const assistantModelIdSchema = z.enum([defaultModel.id, ...otherModels.map((model) => model.id)]);

export type AssistantModelId = z.infer<typeof assistantModelIdSchema>;

/**
 * What the assistant knows about Pasquale. Each line is a short, checkable fact: small models
 * ground better on terse bullets than on prose, and nothing here should need inventing around.
 */
export const assistantProfile = {
  name: "Pakybot",
  facts: [
    `${siteConfig.author.name} is a senior software engineer from Naples, Italy, born in 1991.`,
    "He studied chemical engineering before moving into software, and brings an engineer's systems thinking to product work.",
    `He has worked in software since September 2019 (${yearsOfExperience()}+ years).`,
    "He is also a musician.",
    "Beyond his title he often acts as software architect, team leader, project manager and mentor, and takes ownership of unclear problems until they become working solutions.",
  ],
  experience: [
    "Domains: banking, energy, maritime logistics and public administration, often for large organisations.",
    "Built microservice architectures, big data pipelines with Apache Kafka and Apache Flink, and frontend platforms with Angular, React and Next.js.",
    "Built internal automation tools that dramatically reduced team workload; some became product candidates.",
    "Trained teams from zero knowledge to shipping real applications, and bridges technical and non-technical people.",
  ],
  stack: {
    Backend: "Java, Spring Boot, Node.js, Express",
    Frontend: "Angular, React, Next.js, TypeScript, Tailwind CSS",
    Data: "PostgreSQL, Oracle, MongoDB, Apache Kafka, Apache Flink",
    Exploring: siteConfig.exploring,
  },
  mentoring: [
    "Focuses on active listening and on helping people see their own value.",
    "Known for raising team confidence and cohesion; developers he mentored keep coming back for advice.",
  ],
  product: [
    "Builds for user experience, simplicity and practical impact.",
    "Experiments with AI-driven interfaces, local-first apps and tools that cut friction between design and development. This assistant runs entirely in the visitor's browser.",
  ],
  contact: {
    GitHub: `https://github.com/${siteConfig.github.owner}`,
    LinkedIn: siteConfig.contact.linkedin,
    Email: siteConfig.contact.email,
  },
} as const;

export const assistantSuggestions = [
  "Why would a team hire Pasquale?",
  "What has he written about Kafka?",
  "Summarise his latest article",
  "Which projects is he working on?",
] as const;
