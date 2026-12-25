function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

export function passwordResetEmail(input: { name: string; url: string; ttlMin: number }): EmailContent {
  const name = esc(input.name);
  const url = esc(input.url);
  const subject = "Reset your TopicPulse password";
  const text = [
    `Hi ${input.name},`,
    "",
    `We received a request to reset your TopicPulse password. Open this link within ${input.ttlMin} minutes to set a new one:`,
    "",
    input.url,
    "",
    "If you did not ask to reset your password, you can safely ignore this email — your current password will keep working. Nobody can access your account with this link alone without setting a new password.",
    "",
    "For your security, this link can be used once and expires automatically.",
    "",
    "— TopicPulse",
    "You are receiving this because a password reset was requested for your account.",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background-color:#0b1220;padding:22px 28px;">
                <span style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Topic<span style="color:#fbbf24;">Pulse</span></span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 28px 8px 28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#111827;">Reset your password</h1>
                <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#374151;">Hi ${name},</p>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#374151;">
                  We received a request to reset your TopicPulse password. Click the button below to choose a new one. This link is valid for
                  <strong>${input.ttlMin} minutes</strong> and can be used only once.
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="border-radius:10px;background-color:#0b1220;">
                      <a href="${url}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:600;color:#fbbf24;text-decoration:none;border-radius:10px;">Reset password</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:22px 0 0 0;font-size:12px;line-height:1.6;color:#6b7280;">
                  If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="margin:6px 0 0 0;font-size:12px;line-height:1.6;word-break:break-all;">
                  <a href="${url}" style="color:#2563eb;">${url}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 30px 28px;">
                <p style="margin:0;padding-top:18px;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.6;color:#6b7280;">
                  Didn't request this? You can safely ignore this email — your password will stay the same. For extra security, resetting your
                  password signs out all other devices.
                </p>
                <p style="margin:12px 0 0 0;font-size:12px;line-height:1.6;color:#9ca3af;">— TopicPulse · Market news, decoded.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
