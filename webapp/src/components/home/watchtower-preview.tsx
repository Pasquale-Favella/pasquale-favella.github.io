"use client";

import { motion, useTransform } from "motion/react";
import { useEditorialClock } from "@/components/home/editorial-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const views = [
  { id: "tools", label: "Tools", description: "Compare activity across coding tools.", samples: [28, 43, 33, 55, 36, 66, 48, 63, 74, 53, 87, 58, 73, 65, 86, 71, 93, 68, 81, 97] },
  { id: "models", label: "Models", description: "See how usage varies by model.", samples: [58, 39, 53, 62, 51, 78, 60, 71, 39, 69, 54, 79, 64, 76, 49, 91, 63, 80, 65, 84] },
  { id: "projects", label: "Projects", description: "Break down activity by workspace and task.", samples: [36, 48, 28, 54, 47, 37, 68, 52, 46, 73, 64, 46, 81, 56, 71, 53, 89, 69, 55, 91] },
] as const;

function Bar({ sample, index }: { sample: number; index: number }) {
  const { phase } = useEditorialClock();
  const scaleY = useTransform(phase, (value) => sample / 110 + Math.sin(value * 2 - 0.42 * index) * 0.09);
  return <motion.div className="h-full min-w-0 flex-1 origin-bottom rounded-t-xs bg-linear-to-t from-[#2c5db2] to-[#fa704f]" style={{ scaleY }} />;
}

export function WatchtowerPreview({ title }: { title: string }) {
  return (
    <Card className="gap-4 border-[#263a62] bg-[#111a30] py-5 text-[#f2e8df] shadow-none sm:gap-6 sm:py-7">
      <CardHeader className="gap-1.5 px-4 sm:px-7">
        <CardTitle className="font-editorial text-2xl font-medium sm:text-3xl">{title} usage overview</CardTitle>
        <CardDescription className="text-[#b8c6df]">Interactive preview with illustrative data.</CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-7">
        <Tabs defaultValue="tools" className="gap-4 sm:gap-6">
          <TabsList variant="line" aria-label="Usage breakdown" className="gap-2 border-b border-[#405077] sm:gap-4">
            {views.map(({ id, label }) => (
              <TabsTrigger key={id} value={id} className="px-2 text-[#b8c6df] hover:text-white data-active:text-white after:bg-[#fa704f]">{label}</TabsTrigger>
            ))}
          </TabsList>
          {views.map(({ id, description, samples }) => (
            <TabsContent key={id} value={id} className="space-y-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9dc2f6]">
              <div aria-hidden="true" className="relative flex h-32 items-end gap-[3px] overflow-hidden border-b border-[#50618b] sm:h-44 sm:gap-1.5">
                <div className="pointer-events-none absolute inset-0 flex flex-col justify-evenly" aria-hidden="true">
                  <div className="border-t border-[#31405e]" /><div className="border-t border-[#31405e]" /><div className="border-t border-[#31405e]" />
                </div>
                {samples.map((sample, index) => <Bar key={index} sample={sample} index={index} />)}
              </div>
              <p className="text-[#d4dcec]">{description}</p>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
