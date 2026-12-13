import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";

/** True when the web app is running inside the native Android shell. */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

// Android hardware/system back button: handlers run last-registered-first so
// the top-most surface (open modal, active exam) claims the press before the
// app considers exiting. A handler returning true has consumed the event.
const backHandlers: Array<() => boolean> = [];

export function registerBackHandler(handler: () => boolean): () => void {
  backHandlers.push(handler);
  return () => {
    const index = backHandlers.indexOf(handler);
    if (index >= 0) backHandlers.splice(index, 1);
  };
}

export async function initNative(): Promise<void> {
  if (!isNative()) return;

  CapApp.addListener("backButton", () => {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      if (backHandlers[i]()) return;
    }
    CapApp.exitApp();
  });

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#050505" });
  } catch {
    // status bar styling is cosmetic; never block startup on it
  }
}

/** Fade the branded splash out once the web app has painted its first frame. */
export async function hideNativeSplash(): Promise<void> {
  if (!isNative()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 450 });
  } catch {
    // plugin may already have hidden it
  }
}

import { useEffect } from "react";

/**
 * Registers an Android back-button handler while mounted. Handlers run in
 * last-registered-first order, so deeper screens naturally claim the press
 * before shallower ones. Return true when the press was consumed; false lets
 * it fall through (ultimately closing the app).
 */
export function useAndroidBack(handler: () => boolean): void {
  useEffect(() => registerBackHandler(handler));
}
