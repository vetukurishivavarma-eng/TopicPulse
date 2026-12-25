import { env } from "../env";
import { hmacSha256Hex, safeEqual } from "../crypto";

function unsubscribeSecret(): string {
  return env.cronSecret ? `${env.cronSecret}:unsubscribe` : "topicpulse-dev-unsubscribe-salt";
}

export function unsubscribeToken(userId: string): string {
  return hmacSha256Hex(unsubscribeSecret(), userId).slice(0, 40);
}

export function unsubscribeUrl(userId: string): string {
  return `${env.appUrl}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;
}

export function verifyUnsubscribeToken(userId: string, token: string): boolean {
  if (!userId || !token) return false;
  return safeEqual(unsubscribeToken(userId), token);
}
