"use client";

import { useChat } from "@ai-sdk/react";
import { useAtom, useAtomValue } from "jotai";
import { ArrowUp, Brain, Check, ChevronDown, Copy, Cpu, RefreshCcw, RotateCcw, SquarePen, Square, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ComponentProps, type FormEvent, type KeyboardEvent } from "react";
import { Bubble, BubbleContent, BubbleGroup } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { assistantModels, assistantProfile, assistantSuggestions, type AssistantModelId } from "@/config/assistant";
import { siteConfig } from "@/config/site";
import { AssistantMarkdown } from "./assistant-markdown";
import { ArticleSources, ChainOfThought, isStepPart } from "./assistant-steps";
import { InkProgress, InkThinking } from "./ink-loader";
import { PakybotSun, type PakybotMood } from "./pakybot-sun";
import { useWebGPU } from "@/hooks/use-webgpu";
import { assistantModelAtom, assistantModelIdAtom, assistantThinkingAtom } from "@/stores/assistant";
import { assistantChat } from "./chat";
import type { AssistantUIMessage } from "./tools";

const eyebrow = "flex items-center gap-3 text-[0.68rem] font-semibold tracking-[0.22em] text-primary uppercase after:block after:h-px after:w-7 after:bg-current after:content-['']";



function DownloadProgress({ progress, size }: { progress: number; size: string }) {
  // The last percent covers reading the file back from the cache and compiling it for WebGPU.
  const compiling = progress >= 99;
  return (
    <div className="w-full max-w-sm rounded-xl border border-border/70 bg-card/60 p-3">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium">{compiling ? "Preparing the model for your GPU" : `Downloading the model · ${size}`}</span>
        {!compiling && <span className="tabular-nums text-muted-foreground">{progress}%</span>}
      </div>
      <div className="mt-2"><InkProgress value={progress} label="Model download" /></div>
      <p className="mt-2 text-[0.7rem] leading-relaxed text-muted-foreground">{compiling ? "This can take up to a minute on first load." : "Only the first time: your browser keeps it for the next visit."}</p>
    </div>
  );
}

/** A ghost icon button with a tooltip, as in the shadcn Message pattern. */
function MessageAction({ label, children, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={label} className="text-muted-foreground hover:text-foreground" {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function CopyAction({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);
  return (
    <MessageAction label={copied ? "Copied" : "Copy"} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => {})}>
      {copied ? <Check /> : <Copy />}
    </MessageAction>
  );
}


type ChatMessageProps = {
  message: AssistantUIMessage;
  streaming: boolean;
  size: string;
  onNavigate: () => void;
  onRetry?: () => void;
};

function ChatMessage({ message, streaming, size, onNavigate, onRetry }: ChatMessageProps) {
  if (message.role === "user") {
    const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
    return (
      <Message align="end">
        <MessageContent>
          <Bubble align="end" variant="tinted">
            <BubbleContent className="text-[0.95rem] whitespace-pre-wrap">{text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }

  const steps = message.parts.filter(isStepPart);
  const texts = message.parts.filter((part) => part.type === "text" && part.text.trim().length > 0);
  const answer = texts.map((part) => (part.type === "text" ? part.text : "")).join("\n\n");
  const answering = texts.length > 0;
  const download = message.parts.findLast((part) => part.type === "data-modelDownloadProgress");
  const downloading = streaming && download?.type === "data-modelDownloadProgress" && download.data.status === "downloading" ? download.data : undefined;

  // What the mascot acts out: searching while a tool runs, thinking until the first word, then writing.
  const searching = steps.some((part) => part.type.startsWith("tool-") && "state" in part && part.state !== "output-available" && part.state !== "output-error");
  const mood: PakybotMood = !streaming ? "resting" : answering ? "writing" : searching ? "searching" : "thinking";

  return (
    <Message align="start">
      <MessageAvatar className="size-9 self-start overflow-visible rounded-none bg-transparent group-has-data-[slot=message-footer]/message:translate-y-0 sm:size-11">
        <PakybotSun mood={mood} frozen={!streaming} intro={false} className="size-9 sm:size-11" />
      </MessageAvatar>
      <MessageContent className="gap-3">
        <MessageHeader className="px-0 font-editorial text-sm font-normal tracking-tight text-foreground">{assistantProfile.name}</MessageHeader>
        {downloading && <DownloadProgress progress={downloading.progress ?? 0} size={size} />}
        {steps.length > 0 ? (
          <ChainOfThought steps={steps} streaming={streaming} answering={answering} thoughtMs={message.metadata?.thoughtMs} onNavigate={onNavigate} />
        ) : (
          streaming && !answering && !downloading && <InkThinking mark={false} />
        )}
        {texts.map((part, index) =>
          part.type === "text" ? (
            <Bubble key={index} variant="ghost">
              <BubbleContent>
                <AssistantMarkdown text={part.text} streaming={streaming && part.state === "streaming"} onNavigate={onNavigate} />
              </BubbleContent>
            </Bubble>
          ) : null,
        )}
        {!streaming && <ArticleSources steps={steps} onNavigate={onNavigate} />}
        {!streaming && answering && (
          <MessageFooter className="-ml-2 gap-0.5 px-0">
            <CopyAction text={answer} />
            {onRetry && (
              <MessageAction label="Regenerate" onClick={onRetry}>
                <RefreshCcw />
              </MessageAction>
            )}
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

function EmptyState({ webgpu, size, onPick }: { webgpu: boolean | undefined; size: string; onPick: (text: string) => void }) {
  return (
    <div className="flex min-h-full flex-col justify-end gap-5 pb-2 sm:gap-7">
      <div>
        <p className="font-editorial text-[1.75rem] leading-[1.02] sm:text-[2rem] tracking-[-0.055em] text-balance">
          Ask about {siteConfig.author.firstName}’s <em className="text-primary">work</em>, ideas and writing.
        </p>
        <p className="mt-3 max-w-[38ch] text-sm leading-relaxed text-muted-foreground">
          I answer from his profile and can search and read every article on this site for you.
        </p>
      </div>
      <BubbleGroup aria-label="Suggested questions">
        {assistantSuggestions.map((suggestion) => (
          <Bubble key={suggestion} variant="outline">
            <BubbleContent asChild>
              <button type="button" className="cursor-pointer border-border/80 bg-card/50 text-[0.9rem]" onClick={() => onPick(suggestion)}>
                {suggestion}
              </button>
            </BubbleContent>
          </Bubble>
        ))}
      </BubbleGroup>
      <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
        <Cpu aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-(--circuit)" />
        {webgpu === false
          ? "This browser has no WebGPU, which the model needs. Try a recent Chrome, Edge or Safari."
          : `Runs on your GPU with WebGPU. The first answer downloads ${size} from Hugging Face once, and nothing you type leaves this device.`}
      </p>
    </div>
  );
}

/** A pressed-state toggle beside the model menu: thinking makes replies more careful and slower. */
function ThinkingToggle({ disabled }: { disabled: boolean }) {
  const [enabled, setThinking] = useAtom(assistantThinkingAtom);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <InputGroupButton
          type="button"
          size="sm"
          variant="ghost"
          aria-pressed={enabled}
          disabled={disabled}
          onClick={() => setThinking(!enabled)}
          className="gap-1.5 rounded-full px-2.5 text-muted-foreground hover:text-foreground aria-pressed:bg-primary/10 aria-pressed:text-primary aria-pressed:hover:bg-primary/15 aria-pressed:hover:text-primary"
        >
          <Brain aria-hidden="true" className="transition-transform group-aria-pressed/button:scale-110 motion-reduce:transition-none" />
          Think
        </InputGroupButton>
      </TooltipTrigger>
      <TooltipContent>{enabled ? "Thinking on · more careful, slower answers" : "Thinking off · faster answers"}</TooltipContent>
    </Tooltip>
  );
}

/** The shadcn Model Selector pattern: a dropdown in the prompt box's bottom bar. */
function ModelMenu({ disabled }: { disabled: boolean }) {
  const [value, setSelectedModel] = useAtom(assistantModelIdAtom);
  const current = assistantModels.find((model) => model.id === value) ?? assistantModels[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <InputGroupButton size="sm" variant="ghost" className="ml-auto min-w-0 text-muted-foreground" aria-label={`Model: ${current.label}`} disabled={disabled}>
          <span className="truncate">{current.label}</span>
          <ChevronDown aria-hidden="true" />
        </InputGroupButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Model · runs on your device</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={value} onValueChange={(next) => setSelectedModel(next as AssistantModelId)}>
            {assistantModels.map((model) => (
              <DropdownMenuRadioItem key={model.id} value={model.id} className="items-start py-2">
                <span className="grid gap-0.5">
                  <span>{model.label}</span>
                  <span className="text-xs text-muted-foreground">{model.summary} · {model.size}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AssistantConversation({ onNavigate }: { onNavigate: () => void }) {
  const { messages, sendMessage, status, error, stop, regenerate, setMessages, clearError } = useChat({ chat: assistantChat, throttle: 50 });
  const [input, setInput] = useState("");
  const webgpu = useWebGPU();
  const { size } = useAtomValue(assistantModelAtom);
  const busy = status === "submitted" || status === "streaming";
  const last = messages.at(-1);
  const unsupported = webgpu === false;

  function send(text: string) {
    const message = text.trim();
    if (!message || busy || unsupported) return;
    sendMessage({ text: message });
    setInput("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  }

  function reset() {
    stop();
    clearError();
    setMessages([]);
  }

  return (
    <>
      <SheetHeader className="gap-4 border-b border-border/70 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:px-5 sm:pt-6 sm:pb-4">
        <div className="flex items-start gap-3 pr-9 sm:gap-4">
          <div className="min-w-0 flex-1">
            <p className={eyebrow}>Local AI</p>
            <SheetTitle className="mt-1.5 font-editorial text-[2.1rem] leading-[0.88] sm:mt-2.5 sm:text-[2.7rem] font-normal tracking-[-0.075em]">{assistantProfile.name}</SheetTitle>
            <SheetDescription className="mt-2.5 leading-relaxed max-sm:sr-only">Questions about {siteConfig.author.firstName}, his projects and his articles, answered in your browser.</SheetDescription>
          </div>
          <span aria-hidden="true" lang="ja" className="ink-hanko max-sm:scale-85 max-sm:origin-top-right">問答</span>
        </div>
      </SheetHeader>

      <MessageScrollerProvider autoScroll>
        <MessageScroller className="flex-1">
          <MessageScrollerViewport>
            <MessageScrollerContent className="px-4 py-5 sm:px-5 sm:py-6">
              {messages.length === 0 ? (
                <EmptyState webgpu={webgpu} size={size} onPick={send} />
              ) : (
                messages.map((message) => (
                  <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
                    <ChatMessage
                      message={message}
                      streaming={busy && message === last}
                      size={size}
                      onNavigate={onNavigate}
                      onRetry={message === last && message.role === "assistant" ? () => regenerate({ messageId: message.id }) : undefined}
                    />
                  </MessageScrollerItem>
                ))
              )}
              {status === "submitted" && last?.role === "user" && (
                <Message align="start">
                  <MessageAvatar className="size-9 self-start overflow-visible rounded-none bg-transparent group-has-data-[slot=message-footer]/message:translate-y-0 sm:size-11">
                    <PakybotSun mood="thinking" className="size-9 sm:size-11" />
                  </MessageAvatar>
                  <MessageContent className="gap-3">
                    <MessageHeader className="px-0 font-editorial text-sm font-normal tracking-tight text-foreground">{assistantProfile.name}</MessageHeader>
                    <InkThinking mark={false} />
                  </MessageContent>
                </Message>
              )}
              {error && (
                <Message align="start">
                  <MessageContent>
                    <Bubble variant="destructive">
                      <BubbleContent className="grid gap-2">
                        <span className="flex items-start gap-2"><TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error.message || "Something went wrong."}</span>
                        <Button type="button" variant="outline" size="xs" className="w-fit" onClick={() => regenerate()}>
                          <RotateCcw aria-hidden="true" /> Try again
                        </Button>
                      </BubbleContent>
                    </Bubble>
                  </MessageContent>
                </Message>
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      <form onSubmit={submit} className="border-t border-border/70 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-3">
        <InputGroup className="rounded-xl border-border bg-card shadow-[0_6px_18px_-12px_color-mix(in_srgb,var(--foreground)_40%,transparent)] has-disabled:bg-card has-disabled:opacity-100 has-[[data-slot=input-group-control]:disabled]:opacity-60 dark:bg-card dark:has-disabled:bg-card">
          <InputGroupTextarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Ask about Pasquale, his work or an article…"
            aria-label="Message"
            enterKeyHint="send"
            disabled={unsupported}
            className="max-h-40 min-h-11 p-3 text-base sm:text-sm"
          />
          <InputGroupAddon align="block-end">
            <Tooltip>
              <TooltipTrigger asChild>
                <InputGroupButton
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  className="rounded-full"
                  aria-label="New chat"
                  onClick={reset}
                  disabled={messages.length === 0 && !error}
                >
                  <SquarePen aria-hidden="true" />
                </InputGroupButton>
              </TooltipTrigger>
              <TooltipContent>New chat</TooltipContent>
            </Tooltip>
            <ThinkingToggle disabled={busy} />
            <ModelMenu disabled={busy} />
            {busy ? (
              <InputGroupButton type="button" size="icon-sm" variant="outline" className="rounded-full" onClick={() => stop()} aria-label="Stop">
                <Square aria-hidden="true" className="size-3 fill-current" />
              </InputGroupButton>
            ) : (
              <InputGroupButton type="submit" size="icon-sm" variant="default" className="rounded-full" disabled={!input.trim() || unsupported} aria-label="Send">
                <ArrowUp aria-hidden="true" />
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
        <p className="mt-2 text-center text-[0.68rem] text-muted-foreground">Runs locally in your browser · a small model can be wrong</p>
      </form>
    </>
  );
}

export function AssistantPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="gap-0 bg-background bg-[url(/paper-grain.webp)] bg-size-[16rem_16rem] p-0 data-[side=right]:h-dvh data-[side=right]:w-full max-sm:data-[side=right]:border-l-0 data-[side=right]:sm:max-w-lg motion-reduce:animate-none!"
      >
        <AssistantConversation onNavigate={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}
