export interface SystemAlertPayload {
  id: string;
  title: string;
  body: string;
  url: string;
  tag?: string;
  soundEnabled?: boolean;
}

export interface IncomingNotificationDoc {
  id: string;
  type: "new_booking" | "chat_alert";
  mode?: "booking" | "preorder" | "inquiry";
  entryChannel?: "live_booking_page" | "manual_app_entry";
  brandSlug: string;
  brandName?: string;
  refCode?: string;
  threadId?: string;
  guestName?: string;
  summary?: string;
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

export function isIosSafariWithoutPwa(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true;
  return isIos && !isStandalone;
}

export async function requestBrowserAndHomeScreenAlerts(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  await registerHvslotServiceWorker();
  if (Notification.permission === "granted") return "granted";
  return await Notification.requestPermission();
}

export async function syncHomeScreenBadge(unreadCount: number): Promise<void> {
  if (typeof navigator === "undefined") return;
  try {
    const nav = navigator as any;
    if (unreadCount > 0 && typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(unreadCount);
    } else if (unreadCount <= 0 && typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    }
  } catch {
    // Ignore on browsers that do not support Badging API
  }
}

export function playAlertChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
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
  } catch {
    // Ignore autoplay audio restrictions before first user gesture
  }
}

export async function triggerSystemAlert(payload: SystemAlertPayload): Promise<void> {
  if (payload.soundEnabled !== false) {
    playAlertChime();
  }

  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    if (reg?.active) {
      reg.active.postMessage({
        type: "SHOW_NOTIFICATION",
        payload: {
          title: payload.title,
          body: payload.body,
          url: payload.url,
          tag: payload.tag || payload.id
        }
      });
      return;
    }

    const n = new Notification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      tag: payload.tag || payload.id
    });
    n.onclick = () => {
      window.focus();
      window.location.href = payload.url;
    };
  } catch {
    // Ignore notification display errors
  }
}

export async function dispatchIncomingNotificationToDevice(
  notif: IncomingNotificationDoc,
  currentUserUid?: string,
  soundEnabled = true
): Promise<void> {
  if (notif.actorUid && currentUserUid && notif.actorUid === currentUserUid) {
    return;
  }

  const brandLabel = notif.brandName || notif.brandSlug;
  const isChat = notif.type === "chat_alert";

  const title = isChat
    ? `💬 Live Chat — ${brandLabel}`
    : notif.mode === "preorder"
    ? `📦 New Pre-Order ${notif.refCode || ""} — ${brandLabel}`
    : notif.mode === "inquiry"
    ? `📩 New Inquiry ${notif.refCode || ""} — ${brandLabel}`
    : `📅 New Slot ${notif.refCode || ""} — ${brandLabel}`;

  const defaultUrl = isChat
    ? `/${notif.brandSlug}?tab=chat&thread=${encodeURIComponent(notif.threadId || "")}`
    : `/${notif.brandSlug}?tab=${notif.mode === "preorder" ? "preorders" : "bookings"}&ref=${encodeURIComponent(notif.refCode || "")}`;

  await triggerSystemAlert({
    id: notif.id,
    title,
    body: notif.summary || `${notif.guestName || "Guest"} submitted a new request.`,
    url: notif.targetUrl || defaultUrl,
    tag: isChat ? `chat-${notif.threadId || notif.id}` : `booking-${notif.refCode || notif.id}`,
    soundEnabled
  });
}
