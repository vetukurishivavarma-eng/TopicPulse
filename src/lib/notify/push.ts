import * as webPushModule from "web-push";
import { env } from "../env";
import { getSqlite, getKv, setKv } from "../db";

type WebPush = typeof import("web-push");
const webpush: WebPush =
  (webPushModule as unknown as { default?: WebPush }).default ?? (webPushModule as unknown as WebPush);

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  impact?: string;
}

export function getVapidKeys(): VapidKeys {
  if (env.vapidPublicKey && env.vapidPrivateKey) {
    return { publicKey: env.vapidPublicKey, privateKey: env.vapidPrivateKey };
  }
  const cached = getKv("vapid_keys");
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as VapidKeys;
      if (parsed.publicKey && parsed.privateKey) return parsed;
    } catch {
      /* regenerate below */
    }
  }
  const generated = webpush.generateVAPIDKeys();
  setKv("vapid_keys", JSON.stringify(generated));
  return generated;
}

let configured = false;

function configure(): void {
  if (configured) return;
  const keys = getVapidKeys();
  webpush.setVapidDetails(env.vapidSubject, keys.publicKey, keys.privateKey);
  configured = true;
}

interface SubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function getSubscriptionCount(userId: string): number {
  const row = getSqlite().prepare("SELECT COUNT(*) AS count FROM push_subscriptions WHERE user_id = ?").get(userId) as { count: number };
  return row.count;
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<number> {
  const sqlite = getSqlite();
  const subs = sqlite.prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?").all(userId) as SubRow[];
  if (subs.length === 0) return 0;

  try {
    configure();
  } catch (error) {
    console.error("[push] failed to configure VAPID:", error);
    return 0;
  }

  let sent = 0;
  const removeStmt = sqlite.prepare("DELETE FROM push_subscriptions WHERE id = ?");
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
        { TTL: 3600 * 6, urgency: "high" },
      );
      sent += 1;
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        try {
          removeStmt.run(sub.id);
        } catch {
          /* ignore */
        }
      } else {
        console.error("[push] send failed:", statusCode ?? (error as Error).message);
      }
    }
  }
  return sent;
}
