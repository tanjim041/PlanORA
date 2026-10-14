"use client";

import React, { useEffect, useState, useCallback } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { WifiOff, Download, RefreshCw, X, Share } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PwaController() {
  const isOnline = usePlanoraStore((s) => s.isOnline);
  const setIsOnline = usePlanoraStore((s) => s.setIsOnline);
  const pendingOfflineMutations = usePlanoraStore((s) => s.pendingOfflineMutations);
  const reconcileOfflineMutations = usePlanoraStore((s) => s.reconcileOfflineMutations);
  const showToast = usePlanoraStore((s) => s.showToast);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosPrompt, setShowIosPrompt] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);
  const [dismissedOfflineBanner, setDismissedOfflineBanner] = useState(false);

  // 1. Online / Offline network listeners
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      setDismissedOfflineBanner(false);
      showToast("Connection restored. Syncing offline changes...");
      reconcileOfflineMutations();
    };

    const handleOffline = () => {
      setIsOnline(false);
      showToast("You are offline. Changes will be saved locally.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial check
    setIsOnline(navigator.onLine);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [setIsOnline, reconcileOfflineMutations, showToast]);

  // 2. Service Worker registration & update lifecycle
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        // Check if there is already an active waiting worker
        if (reg.waiting) {
          setUpdateWaiting(reg.waiting);
        }

        // Listen for new updates
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                // New update available and ready to activate
                setUpdateWaiting(newWorker);
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn("[PwaController] SW registration skipped or failed:", err);
      });
  }, []);

  // 3. Installation prompt detection
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Detect standalone display mode
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    // Detect iOS devices
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIos(isIosDevice);

    // Capture beforeinstallprompt for Chromium/Android browsers
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleApplyUpdate = useCallback(() => {
    if (updateWaiting) {
      updateWaiting.postMessage({ type: "SKIP_WAITING" });
    }
  }, [updateWaiting]);

  const handleInstallClick = useCallback(async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
        showToast("Planora installed successfully!");
      }
    } else if (isIos) {
      setShowIosPrompt(true);
    }
  }, [installPrompt, isIos, showToast]);

  return (
    <>
      {/* 1. Offline Mode Banner */}
      {!isOnline && !dismissedOfflineBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-0 inset-x-0 z-[100] bg-amber-600/90 text-white backdrop-blur-md px-4 py-2.5 text-xs font-medium flex items-center justify-between shadow-md animate-in slide-in-from-top duration-300"
        >
          <div className="flex items-center space-x-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-200" />
            <span>
              Offline Mode — Changes are saved locally and will sync when reconnected.
              {pendingOfflineMutations > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-800 text-[10px] font-bold">
                  {pendingOfflineMutations} pending
                </span>
              )}
            </span>
          </div>
          <button
            onClick={() => setDismissedOfflineBanner(true)}
            className="p-1 hover:bg-white/10 rounded transition-colors text-amber-100"
            aria-label="Dismiss offline banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Service Worker Update Notification Banner */}
      {updateWaiting && (
        <div
          role="alert"
          className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-[95] max-w-sm bg-stone-900 dark:bg-stone-800 text-stone-100 border border-stone-700 rounded-xl p-3.5 shadow-2xl flex items-center justify-between space-x-3 animate-in slide-in-from-bottom duration-300"
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-950 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-800">
              <RefreshCw className="w-4 h-4 animate-spin-slow" />
            </div>
            <div>
              <p className="text-xs font-semibold">Update Available</p>
              <p className="text-[11px] text-stone-400">A fresh build of Planora is ready.</p>
            </div>
          </div>
          <button
            onClick={handleApplyUpdate}
            className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors shrink-0 shadow-sm"
          >
            Update
          </button>
        </div>
      )}

      {/* 3. iOS Install Guidance Modal */}
      {showIosPrompt && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100 flex items-center space-x-2">
                <Download className="w-4 h-4 text-emerald-600" />
                <span>Install Planora on iOS</span>
              </h3>
              <button
                onClick={() => setShowIosPrompt(false)}
                className="text-stone-400 hover:text-stone-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              To install Planora as a standalone mobile app on your iPhone:
            </p>
            <ol className="text-xs text-stone-700 dark:text-stone-300 space-y-2 list-decimal list-inside bg-stone-100 dark:bg-stone-800/50 p-3 rounded-xl border border-stone-200 dark:border-stone-700/50">
              <li>
                Tap the <Share className="w-3.5 h-3.5 inline mx-1 text-emerald-600" /> <strong>Share</strong> button in Safari toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> in the top-right corner.
              </li>
            </ol>
            <button
              onClick={() => setShowIosPrompt(false)}
              className="w-full py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl text-xs font-medium transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* 4. Supported Installation Floating Button (when installable and not in standalone) */}
      {!isStandalone && (installPrompt || (isIos && !showIosPrompt)) && (
        <div className="hidden lg:block fixed bottom-6 left-6 z-40">
          <button
            onClick={handleInstallClick}
            className="flex items-center space-x-2 px-3 py-2 bg-stone-900/90 dark:bg-stone-100/90 text-white dark:text-stone-900 text-xs font-medium rounded-full shadow-lg backdrop-blur-md hover:scale-105 active:scale-95 transition-all border border-stone-800 dark:border-stone-200"
            title="Install Planora as PWA"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install Planora</span>
          </button>
        </div>
      )}
    </>
  );
}
