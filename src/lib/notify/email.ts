import { env } from "../env";

export async function sendEmail(
  to: string,
  subject: string,
  text: string,
  html?: string,
  headers?: Record<string, string>,
): Promise<boolean> {
  if (!env.resendApiKey) {
    console.log(`[email:dev] to=${to} subject="${subject}"`);
    return true;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [to],
        subject,
        text,
        ...(html ? { html } : {}),
        ...(headers && Object.keys(headers).length > 0 ? { headers } : {}),
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) {
      console.error("[email] provider error", response.status, await response.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] send failed:", (error as Error).message);
    return false;
  }
}
