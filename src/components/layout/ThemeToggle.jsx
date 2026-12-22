"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_THEME, THEME_STORAGE_KEY } from "@/lib/storage";

export function applyThemeToDocument(theme) {
  if (typeof document === "undefined") return;
  const isDark = theme !== "light";
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}

function readStoredTheme() {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return DEFAULT_THEME;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initialTheme = readStoredTheme();
    applyThemeToDocument(initialTheme);
    setTheme(initialTheme);
    setMounted(true);

    const handleStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        const nextTheme = event.newValue === "light" ? "light" : "dark";
        applyThemeToDocument(nextTheme);
        setTheme(nextTheme);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function handleToggle() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    applyThemeToDocument(nextTheme);
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Non-fatal if localStorage is unavailable
    }
  }

  const isDark = !mounted || theme === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      onClick={handleToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className="bg-background/80 hover:bg-background"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
