"use client";

import type { ReasoningUIPart } from "ai";
import { ArrowUpRight, CircleAlert, CircleCheck, FileText } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import { InkEnso } from "./ink-loader";
import type { ArticleSummary } from "./knowledge";
import type { AssistantUIMessage } from "./tools";

type Part = AssistantUIMessage["parts"][number];
type Status = "running" | "error" | undefined;

export type ToolPart = Extract<Part, { type: "tool-searchArticles" | "tool-readArticle" | "tool-listArticles" }>;
export type StepPart = ToolPart | ReasoningUIPart;

export function isToolPart(part: Part): part is ToolPart {
  return part.type === "tool-searchArticles" || part.type === "tool-readArticle" || part.type === "tool-listArticles";
}

export function isStepPart(part: Part): part is StepPart {
  return isToolPart(part) || (part.type === "reasoning" && part.text.trim().length > 0);
}

function StatusIcon({ status }: { status: Status }) {
  if (status === "running") return <InkEnso className="text-(--vermilion)" />;
  return status === "error" ? <CircleAlert /> : <CircleCheck className="text-(--circuit)" />;
}

/** One step of the chain. Steps with details open on demand; the rest are a single line. */
function Step({ title, status, description, children }: { title: string; status: Status; description?: string; children?: ReactNode }) {
  const line = (
    <TraceLine status={status}>
      <TraceIcon><StatusIcon status={status} /></TraceIcon>
      <TraceTitle>{title}</TraceTitle>
      {description && <TraceDescription>{description}</TraceDescription>}
    </TraceLine>
  );
  if (!children) return line;
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>{children}</TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

function ArticleLines({ articles, onNavigate }: { articles: readonly ArticleSummary[]; onNavigate: () => void }) {
  if (articles.length === 0) return <p className="text-xs">No matching articles.</p>;
  return (
    <Trace>
      {articles.map((article) => (
        <Link key={article.number} href={article.url} onClick={onNavigate}>
          <TraceLine>
            <TraceIcon><FileText /></TraceIcon>
            <TraceTitle>{article.title}</TraceTitle>
            <TraceDescription>No. {article.number}</TraceDescription>
          </TraceLine>
        </Link>
      ))}
    </Trace>
  );
}

function ToolStep({ part, streaming, onNavigate }: { part: ToolPart; streaming: boolean; onNavigate: () => void }) {
  const status: Status = part.state === "output-available" ? undefined : part.state === "output-error" || !streaming ? "error" : "running";
  const verb = (running: string, done: string, failed: string) => (status === "running" ? running : status === "error" ? failed : done);
  const error = part.state === "output-error" && <p className="text-xs text-destructive">{part.errorText}</p>;

  if (part.type === "tool-readArticle") {
    const output = part.state === "output-available" ? part.output : undefined;
    const subject = output?.found ? `“${output.title}”` : `article ${part.input?.number ? `No. ${part.input.number}` : ""}`.trim();
    return (
      <Step status={output && !output.found ? "error" : status} title={output && !output.found ? `Article No. ${output.number} not found` : `${verb("Reading", "Read", "Failed to read")} ${subject}`}>
        {error || (output?.found && output.outline.length > 0 && (
          <ol className="grid gap-1 text-xs">
            {output.outline.slice(0, 8).map((heading, index) => (
              <li key={index} className="truncate"><span className="mr-1.5 tabular-nums text-primary">{String(index + 1).padStart(2, "0")}</span>{heading}</li>
            ))}
          </ol>
        ))}
      </Step>
    );
  }

  const output = part.state === "output-available" ? part.output : undefined;
  const title = part.type === "tool-searchArticles"
    ? `${verb("Searching", "Searched", "Failed to search")} the archive${part.input?.query ? ` for “${part.input.query}”` : ""}`
    : `${verb("Browsing", "Browsed", "Failed to browse")} ${part.input?.tag ? `articles tagged “${part.input.tag}”` : "the latest articles"}`;
  return (
    <Step status={status} title={title} description={output ? `${output.total} found` : undefined}>
      {error || (output && <ArticleLines articles={output.articles} onNavigate={onNavigate} />)}
    </Step>
  );
}

/** A thought is a quiet italic note; the trace content already draws the rule beside it. */
function ReasoningNote({ part }: { part: ReasoningUIPart }) {
  return (
    <p className="max-h-48 overflow-y-auto py-0.5 pr-1 font-editorial text-[0.82rem] leading-relaxed whitespace-pre-wrap text-muted-foreground italic">
      {part.text.trim()}
    </p>
  );
}

function seconds(ms: number) {
  return `${Math.max(1, Math.round(ms / 1000))}s`;
}

/**
 * Thinking without tools follows the shadcn Reasoning pattern: one line, open while the model
 * thinks, folded once it answers.
 */
function Reasoning({ parts, running, thoughtMs }: { parts: ReasoningUIPart[]; running: boolean; thoughtMs?: number }) {
  const [open, setOpen] = useState<boolean>();
  const status: Status = running ? "running" : undefined;
  return (
    <Trace>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon><StatusIcon status={status} /></TraceIcon>
            <TraceTitle>{running ? "Thinking" : "Thought"}</TraceTitle>
            {!running && thoughtMs !== undefined && <TraceDescription>{seconds(thoughtMs)}</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <div className="grid gap-2">
            {parts.map((part, index) => <ReasoningNote key={index} part={part} />)}
          </div>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

/**
 * The shadcn Chain of Thought pattern: one summary line that stays open while the model works,
 * folds away once the answer starts, and opens again on demand. Without tool calls it collapses
 * to a single Reasoning line, so thinking never nests inside thinking.
 */
export function ChainOfThought({ steps, streaming, answering, thoughtMs, onNavigate }: {
  steps: StepPart[];
  streaming: boolean;
  answering: boolean;
  thoughtMs?: number;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState<boolean>();
  const running = streaming && !answering;
  const tools = steps.filter((part) => part.type !== "reasoning");
  const failed = tools.filter((part) => part.state === "output-error").length;
  const status: Status = running ? "running" : failed > 0 ? "error" : undefined;

  if (tools.length === 0) {
    return <Reasoning parts={steps.filter((part) => part.type === "reasoning")} running={running} thoughtMs={thoughtMs} />;
  }

  const title = running
    ? "Researching"
    : `Researched in ${tools.length} ${tools.length === 1 ? "step" : "steps"}${failed > 0 ? `, ${failed} failed` : ""}`;

  return (
    <Trace>
      <TraceCollapsible open={open ?? running} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger>
          <TraceLine status={status}>
            <TraceIcon><StatusIcon status={status} /></TraceIcon>
            <TraceTitle>{title}</TraceTitle>
            {!running && thoughtMs !== undefined && <TraceDescription>{seconds(thoughtMs)}</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {steps.map((part, index) =>
              part.type === "reasoning" ? (
                <ReasoningNote key={index} part={part} />
              ) : (
                <ToolStep key={part.toolCallId} part={part} streaming={streaming} onNavigate={onNavigate} />
              ),
            )}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const maxSources = 3;

/** The articles the reply drew on: the ones it read first, then the best search results. */
export function ArticleSources({ steps, onNavigate }: { steps: readonly StepPart[]; onNavigate: () => void }) {
  const read: ArticleSummary[] = [];
  const found: ArticleSummary[] = [];
  for (const part of steps) {
    if (part.type === "reasoning" || part.state !== "output-available") continue;
    if (part.type === "tool-readArticle") {
      if (part.output.found) read.push(part.output);
    } else {
      found.push(...part.output.articles);
    }
  }
  const sources = [...new Map([...read, ...found].map((article) => [article.number, article])).values()].slice(0, maxSources);
  if (sources.length === 0) return null;

  return (
    <section aria-label="Sources" className="grid gap-2.5">
      <p className="text-[0.65rem] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Sources</p>
      <ul className="grid gap-3">
        {sources.map((article) => (
          <li key={article.number} className="relative border-t border-border/80 pt-3 before:absolute before:-top-[2px] before:left-0 before:size-[4px] before:rounded-full before:bg-(--circuit)">
            <Link href={article.url} onClick={onNavigate} className="group/article grid gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
              <span className="text-[0.65rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                <time dateTime={article.date}>{dateFormatter.format(new Date(article.date))}</time> · No. {article.number}
              </span>
              <span className="flex items-start justify-between gap-3 font-editorial text-lg leading-[1.1] tracking-[-0.03em] wrap-anywhere transition-colors group-hover/article:text-primary">
                {article.title}
                <ArrowUpRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover/article:translate-x-0.5 motion-safe:group-hover/article:-translate-y-0.5" />
              </span>
              {article.tags.length > 0 && <span className="truncate text-xs font-medium text-link">{article.tags.join(" · ")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
