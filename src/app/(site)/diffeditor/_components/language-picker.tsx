"use client";

import { ChevronsUpDown, Code2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type Language = { id: string; label: string };

/** Picks the language both sides are highlighted in, from every language Monaco knows. */
export function LanguagePicker({ languages, value, onChange }: { languages: readonly Language[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = languages.find(({ id }) => id === value)?.label ?? value;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={`Language: ${current}`}
          disabled={languages.length === 0}
          className="h-9 w-44 justify-between gap-2 rounded-full bg-transparent px-3 font-normal sm:w-52 dark:bg-transparent"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Code2 aria-hidden="true" className="text-primary" />
            <span className="truncate">{current}</span>
          </span>
          <ChevronsUpDown aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 rounded-xl border border-border p-0 ring-0">
        <Command className="bg-transparent">
          <CommandInput placeholder="Search languages…" className="text-base sm:text-sm" groupClassName="border-border bg-background dark:bg-background" />
          <CommandList className="max-h-[min(45dvh,18rem)]">
            <CommandEmpty>No language found.</CommandEmpty>
            <CommandGroup>
              {languages.map(({ id, label }) => (
                <CommandItem
                  key={id}
                  value={id}
                  keywords={[label]}
                  data-checked={id === value}
                  className="cursor-pointer data-selected:bg-accent/50"
                  onSelect={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                >
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
