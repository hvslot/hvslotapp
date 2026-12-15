export interface AlertPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  tag: string;
  soundEnabled?: boolean;
}

export async function registerHvslotServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch {
    return null;
  }
}

export function isRunningStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIosSafariWithoutPwa(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  return isIos && !isRunningStandalonePwa();
}

// Must be called inside a user button click ("Enable Browser & Home Screen Alerts")
export async function requestBrowserAndHomeScreenAlerts(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  await registerHvslotServiceWorker();
  const permission = await Notification.requestPermission();
  if (permission === "granted") {
    playAlertChime();
    await triggerSystemAlert({
      id: "setup-test",
      title: "HVSlot Alerts Enabled",
      body: "You will now receive instant alerts when guests chat or book.",
      url: window.location.pathname,
      tag: "hvslot-setup-test",
      soundEnabled: false,
    });
  }
  return permission;
}

export function playAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions before first user gesture
  }
}

export function syncHomeScreenBadge(unreadCount: number): void {
  const nav = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (typeof nav.setAppBadge === "function") {
    if (unreadCount > 0) {
      nav.setAppBadge(unreadCount).catch(() => {});
    } else if (typeof nav.clearAppBadge === "function") {
      nav.clearAppBadge().catch(() => {});
    }
  }
}

export async function triggerSystemAlert(alert: AlertPayload): Promise<void> {
  if (alert.soundEnabled !== false) {
    playAlertChime();
  }

  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const options: NotificationOptions & { renotify?: boolean } = {
    body: alert.body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: alert.tag,
    renotify: true,
    data: { url: alert.url },
  };

  try {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    if (reg && "showNotification" in reg) {
      await reg.showNotification(alert.title, options);
      return;
    }
  } catch {
    // Fallback to standard Window Notification
  }

  const n = new Notification(alert.title, options);
  n.onclick = () => {
    window.focus();
    window.location.href = alert.url;
    n.close();
  };
}