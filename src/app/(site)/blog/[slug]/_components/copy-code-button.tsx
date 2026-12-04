"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyCodeButton({ source }: { source: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const reset = window.setTimeout(() => setStatus("idle"), 2400);
    return () => window.clearTimeout(reset);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={copy} aria-label="Copy code" className="gap-2 text-muted-foreground hover:text-foreground">
        {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {status === "copied" ? "Copied" : status === "error" ? "Try again" : "Copy"}
      </Button>
      <span role="status" className="sr-only">{status === "copied" ? "Code copied" : status === "error" ? "Couldn’t copy code" : ""}</span>
    </>
  );
}
