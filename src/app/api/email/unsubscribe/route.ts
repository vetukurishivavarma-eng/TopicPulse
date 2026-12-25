import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { getClientIp } from "@/lib/http";
import { verifyUnsubscribeToken } from "@/lib/notify/unsubscribe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STYLES = `
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:radial-gradient(1200px 600px at 50% -10%, #12203a 0%, #070b14 60%); color:#e7ecf5; font-family:ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      .card { max-width:440px; width:100%; text-align:center; padding:40px 28px; border:1px solid rgba(255,255,255,0.1); border-radius:24px; background:rgba(11,18,32,0.85); }
      .brand { font-size:18px; font-weight:700; letter-spacing:-0.2px; }
      .brand span { color:#fbbf24; }
      h1 { margin:22px 0 8px; font-size:22px; }
      p { margin:0 0 22px; color:#9aa8bd; font-size:14px; line-height:1.6; }
      .cta { display:inline-flex; align-items:center; justify-content:center; padding:11px 22px; border-radius:12px; background:#fbbf24; color:#070b14; font-weight:600; font-size:14px; text-decoration:none; border:0; cursor:pointer; }
      .cta-secondary { display:inline-block; margin-top:14px; color:#9aa8bd; font-size:13px; text-decoration:underline; }
`;

function document(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${title} · TopicPulse</title>
    <style>${STYLES}</style>
  </head>
  <body>
    <main class="card">
      <div class="brand">Topic<span>Pulse</span></div>
      <h1>${title}</h1>
      ${body}
    </main>
  </body>
</html>`;
}

function htmlResponse(status: number, html: string): NextResponse {
  return new NextResponse(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function invalidPage(): NextResponse {
  return htmlResponse(
    400,
    document(
      "Invalid link",
      `<p>This unsubscribe link is invalid or has been tampered with. Open Settings in TopicPulse to manage your email alerts.</p>
      <a class="cta" href="${env.appUrl}/settings">Go to TopicPulse</a>`,
    ),
  );
}

function confirmPage(userId: string, token: string): NextResponse {
  const action = `${env.appUrl}/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}`;
  return htmlResponse(
    200,
    document(
      "Unsubscribe from email alerts?",
      `<p>We'll turn off email alerts for your TopicPulse account. Push notifications and in-app alerts are not affected.</p>
      <form method="POST" action="${action}">
        <button type="submit" class="cta">Unsubscribe me</button>
      </form>
      <a class="cta-secondary" href="${env.appUrl}/settings">Manage notification settings instead</a>`,
    ),
  );
}

function donePage(): NextResponse {
  return htmlResponse(
    200,
    document(
      "You're unsubscribed",
      `<p>Email alerts are now off for your account. Push notifications and in-app alerts are unchanged. You can turn email alerts back on anytime in Settings.</p>
      <a class="cta" href="${env.appUrl}/settings">Manage notification settings</a>`,
    ),
  );
}

function lookupUser(userId: string): boolean {
  return Boolean(getDb().select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1).get());
}

export function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("u") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!verifyUnsubscribeToken(userId, token)) return invalidPage();
  if (!lookupUser(userId)) {
    return htmlResponse(404, document("Account not found", "<p>This account no longer exists, so there is nothing left to unsubscribe from.</p>"));
  }
  return confirmPage(userId, token);
}

export async function POST(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("u") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!verifyUnsubscribeToken(userId, token)) return invalidPage();
  if (!lookupUser(userId)) {
    return htmlResponse(404, document("Account not found", "<p>This account no longer exists, so there is nothing left to unsubscribe from.</p>"));
  }
  getDb()
    .update(users)
    .set({ notifyEmail: false, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .run();
  audit({ userId, action: "notify.email_unsubscribed", meta: { via: "one_click" }, ip: getClientIp(req) });
  return donePage();
}
