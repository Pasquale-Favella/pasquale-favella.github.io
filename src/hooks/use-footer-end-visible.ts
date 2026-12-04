"use client";

import { useEffect, useState } from "react";

/** True while the footer's last row (with "Back to top") is on screen, so floating controls can step aside. */
export function useFooterEndVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const end = document.querySelector("[data-footer-end]");
    if (!end) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(end);
    return () => observer.disconnect();
  }, []);
  return visible;
}
