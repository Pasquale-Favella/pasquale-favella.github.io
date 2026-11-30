import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-start justify-center gap-6 px-6 py-12">
      <div className="space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Pasquale Favella
        </h1>
        <p className="text-muted-foreground">Portfolio in preparazione.</p>
      </div>
      <Button asChild size="lg" variant="outline">
        <a href="https://ui.shadcn.com/docs">Documentazione shadcn/ui</a>
      </Button>
    </main>
  );
}
