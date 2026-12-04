import { useEffect, useState } from "react";

type CommentThemes = { paper: string; night: string };

const fallback: CommentThemes = {
  paper: "noborder_light",
  night: "transparent_dark",
};

let themeRequest: Promise<CommentThemes> | undefined;

async function loadStyles(name: "paper" | "night" | "editorial") {
  const response = await fetch(`/giscus/${name}.css`);
  if (!response.ok) throw new Error(`Could not load the Giscus ${name} stylesheet`);
  return response.text();
}

function asStylesheet(palette: string, editorial: string) {
  const bytes = new TextEncoder().encode(`${palette}\n${editorial}`);
  return `data:text/css;base64,${btoa(String.fromCharCode(...bytes))}`;
}

function loadThemes() {
  // A data URL gives the hosted iframe the same theme on localhost and on the static site.
  return themeRequest ??= Promise.all([loadStyles("paper"), loadStyles("night"), loadStyles("editorial")])
    .then(([paper, night, editorial]) => ({
      paper: asStylesheet(paper, editorial),
      night: asStylesheet(night, editorial),
    }))
    .catch(() => {
      themeRequest = undefined;
      return fallback;
    });
}

export function useCommentsTheme(dark: boolean) {
  const [themes, setThemes] = useState<CommentThemes>();

  useEffect(() => {
    let active = true;
    void loadThemes().then((loaded) => {
      if (active) setThemes(loaded);
    });
    return () => { active = false; };
  }, []);

  return themes?.[dark ? "night" : "paper"];
}
