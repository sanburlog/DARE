import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme" : "Dark theme"}
      className="press grid h-9 w-9 shrink-0 place-items-center rounded-full border border-foreground/10 text-foreground/70 hover:border-primary/40 hover:text-foreground active:scale-95"
    >
      {isDark ? (
        <Moon className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
      )}
    </button>
  );
}

export default ThemeToggle;
