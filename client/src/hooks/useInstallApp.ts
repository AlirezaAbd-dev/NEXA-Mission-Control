import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const standalone = () => window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function useInstallApp() {
  const [installed, setInstalled] = useState(standalone);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const updateDisplay = () => setInstalled(standalone());
    const onInstall = () => {
      setInstalled(true);
      setPrompt(null);
      setInstructionsOpen(false);
    };
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstall);
    media.addEventListener("change", updateDisplay);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstall);
      media.removeEventListener("change", updateDisplay);
    };
  }, []);

  const install = async () => {
    if (!prompt) {
      setInstructionsOpen(true);
      return;
    }
    setPrompt(null);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") setInstalled(true);
    } catch {
      setInstructionsOpen(true);
    }
  };

  return { installed, instructionsOpen, closeInstructions: () => setInstructionsOpen(false), install };
}
