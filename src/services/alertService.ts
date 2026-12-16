export interface AlertPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  tag?: string;
  soundEnabled?: boolean;
}

export type SystemAlertPayload = AlertPayload;

export interface IncomingNotificationDoc {
  id: string;
  type: "new_booking" | "booking_alert" | "chat_alert" | "escalation" | "new_message";
  mode?: "booking" | "preorder" | "inquiry";
  entryChannel?: "live_booking_page" | "manual_app_entry";
  brandSlug: string;
  brandName?: string;
  refCode?: string;
  threadId?: string;
  guestName?: string;
  summary?: string;
  messagePreview?: string;
  actorUid?: string;
  targetUrl?: string;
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
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIosSafariWithoutPwa(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  return isIos && !isRunningStandalonePwa();
}

// Must be triggered from a user button click ("Enable Browser & Home Screen Alerts")
export async function requestBrowserAndHomeScreenAlerts(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  await registerHvslotServiceWorker();
  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();

  if (permission === "granted") {
    playAlertChime();
    await triggerSystemAlert({
      id: "hvslot-setup-test",
      title: "HVSlot Alerts Enabled",
      body: "You will now receive instant alerts when guests book, pre-order, or chat.",
      url: window.location.pathname || "/",
      tag: "hvslot-setup-test",
      soundEnabled: false,
    });
  }
  return permission;
}

export function playAlertChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.25);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay audio restrictions prior to first user interaction
  }
}

export function syncHomeScreenBadge(unreadCount: number): void {
  if (typeof navigator === "undefined") return;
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
    tag: alert.tag || alert.id,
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

  try {
    const n = new Notification(alert.title, options);
    n.onclick = () => {
      window.focus();
      window.location.href = alert.url;
      n.close();
    };
  } catch {
    // Ignore notification display errors on restricted mobile webviews
  }
}

export async function dispatchIncomingNotificationToDevice(
  notif: IncomingNotificationDoc,
  currentUserUid?: string,
  soundEnabled = true
): Promise<void> {
  // Skip duplicate system alert on the exact device that just created a manual booking
  if (notif.actorUid && currentUserUid && notif.actorUid === currentUserUid) {
    return;
  }

  const brandLabel = notif.brandName || notif.brandSlug;
  const isChat =
    notif.type === "chat_alert" || notif.type === "escalation" || notif.type === "new_message";
  const isEscalation = notif.type === "escalation";
  const code = notif.refCode || (!isChat ? notif.threadId : "") || "";

  const title = isEscalation
    ? `🔔 Staff Reply Needed — ${brandLabel}`
    : isChat
    ? `💬 Live Chat — ${brandLabel}`
    : notif.mode === "preorder"
    ? `📦 New Pre-Order ${code} — ${brandLabel}`.trim()
    : notif.mode === "inquiry"
    ? `📩 New Inquiry ${code} — ${brandLabel}`.trim()
    : `📅 New Slot ${code} — ${brandLabel}`.trim();

  const defaultUrl = isChat
    ? `/${notif.brandSlug}?tab=chat&thread=${encodeURIComponent(notif.threadId || "")}`
    : `/${notif.brandSlug}?tab=${notif.mode === "preorder" ? "preorders" : "bookings"}&ref=${encodeURIComponent(code)}`;

  await triggerSystemAlert({
    id: notif.id,
    title,
    body:
      notif.summary ||
      notif.messagePreview ||
      `${notif.guestName || "Guest"} submitted a new request.`,
    url: notif.targetUrl || defaultUrl,
    tag: isChat ? `chat-${notif.threadId || notif.id}` : `booking-${code || notif.id}`,
    soundEnabled,
  });
}
