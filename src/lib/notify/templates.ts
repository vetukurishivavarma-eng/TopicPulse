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

function shell(input: {
  heading: string;
  innerHtml: string;
  cta?: { label: string; url: string };
  extraHtml?: string;
  footnoteHtml?: string;
  accent?: string;
}): string {
  const accent = input.accent ?? "#0b1220";
  const cta = input.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 0 0;">
                <tr>
                  <td style="border-radius:10px;background-color:${accent};">
                    <a href="${esc(input.cta.url)}" style="display:inline-block;padding:13px 24px;font-size:14px;font-weight:600;color:#fbbf24;text-decoration:none;border-radius:10px;">${esc(input.cta.label)}</a>
                  </td>
                </tr>
              </table>`
    : "";
  const footnote = input.footnoteHtml
    ? `<p style="margin:14px 0 0 0;font-size:12px;line-height:1.6;color:#6b7280;">${input.footnoteHtml}</p>`
    : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(input.heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background-color:${accent};padding:22px 28px;">
                <span style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:-0.2px;">Topic<span style="color:#fbbf24;">Pulse</span></span>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 28px 10px 28px;">
                <h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.3;color:#111827;">${esc(input.heading)}</h1>
                ${input.innerHtml}
                ${cta}
              </td>
            </tr>
            <tr>
              <td style="padding:22px 28px 28px 28px;">
                ${input.extraHtml ? `<p style="margin:0 0 14px 0;font-size:12px;line-height:1.6;word-break:break-all;color:#6b7280;">${input.extraHtml}</p>` : ""}
                <div style="padding-top:16px;border-top:1px solid #e5e7eb;">
                  ${footnote}
                  <p style="margin:10px 0 0 0;font-size:12px;line-height:1.6;color:#9ca3af;">— TopicPulse · Market news, decoded.</p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function p(html: string): string {
  return `<p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#374151;">${html}</p>`;
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function alertEmail(input: {
  name: string;
  topic: string;
  direction: string;
  level: "low" | "medium" | "high";
  title: string;
  body: string;
  action: string;
  url: string;
  unsubscribeUrl: string;
}): EmailContent {
  const subject = `[${input.level.toUpperCase()}] ${input.topic}: ${input.title}`.slice(0, 160);
  const directionLabel = input.direction === "up" ? "Bullish" : input.direction === "down" ? "Bearish" : "Neutral";
  const tone =
    input.direction === "up"
      ? { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0" }
      : input.direction === "down"
        ? { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca" }
        : { bg: "#f3f4f6", fg: "#374151", border: "#e5e7eb" };

  const text = [
    `Hi ${input.name},`,
    "",
    `${input.topic} · ${directionLabel} · ${input.level.toUpperCase()} impact (${subject.replace(/^\[[A-Z]+\]\s*/, "")})`,
    "",
    input.title,
    "",
    input.body,
    "",
    `What to consider: ${input.action}`,
    "",
    `Open the brief: ${input.url}`,
    "",
    "This is informational market intelligence, not investment advice.",
    `Stop email alerts: ${input.unsubscribeUrl}`,
  ].join("\n");

  const innerHtml = `
    ${p(`Hi ${esc(input.name)},`)}
    <div style="margin:0 0 14px 0;">
      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${tone.bg};color:${tone.fg};border:1px solid ${tone.border};font-size:12px;font-weight:700;">${esc(input.topic)} · ${esc(directionLabel)} · ${input.level.toUpperCase()}</span>
    </div>
    ${p(`<strong>${esc(input.title)}</strong>`)}
    ${p(esc(input.body))}
    <div style="margin:16px 0 0 0;padding:14px 16px;border-radius:12px;background-color:#f9fafb;border:1px solid #e5e7eb;">
      <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b7280;">What to consider</p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#111827;">${esc(input.action)}</p>
    </div>`;

  return {
    subject,
    text,
    html: shell({
      heading: `${input.topic}: ${input.title}`.slice(0, 140),
      innerHtml,
      cta: { label: "Open the brief", url: input.url },
      footnoteHtml: `You are receiving this because email alerts are enabled on your TopicPulse account. <a href="${esc(input.unsubscribeUrl)}" style="color:#6b7280;text-decoration:underline;">Unsubscribe from email alerts</a> · <a href="${esc(input.url.replace(/\/alerts\/[^/]+$/, "/settings"))}" style="color:#6b7280;text-decoration:underline;">Manage preferences</a>.`,
    }),
  };
}

export function receiptEmail(input: {
  name: string;
  planName: string;
  priceInr: number;
  periodEnd: number;
  orderId: string;
  paymentId: string;
  settingsUrl: string;
}): EmailContent {
  const amount = formatInr(input.priceInr);
  const until = formatDate(input.periodEnd);
  const subject = `Payment received — TopicPulse ${input.planName} (${amount})`;
  const text = [
    `Hi ${input.name},`,
    "",
    `Thanks for subscribing to TopicPulse ${input.planName}. Your payment was successful and your plan is active.`,
    "",
    `Plan: ${input.planName}`,
    `Amount: ${amount}`,
    `Active until: ${until}`,
    `Order ID: ${input.orderId}`,
    `Payment ID: ${input.paymentId}`,
    "",
    "GST invoice: keep this email for your records; a tax invoice can be issued on request by replying to this address.",
    "",
    `Manage your subscription: ${input.settingsUrl}`,
  ].join("\n");
  const row = (label: string, value: string) =>
    `<tr><td style="padding:7px 0;font-size:13px;color:#6b7280;width:140px;vertical-align:top;">${esc(label)}</td><td style="padding:7px 0;font-size:13px;color:#111827;font-weight:600;word-break:break-all;">${esc(value)}</td></tr>`;
  const innerHtml = `
    ${p(`Hi ${esc(input.name)},`)}
    ${p(`Thanks for subscribing to <strong>TopicPulse ${esc(input.planName)}</strong>. Your payment was successful and your plan is active.`)}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 0 0;width:100%;border-top:1px solid #e5e7eb;">
      ${row("Plan", input.planName)}
      ${row("Amount paid", amount)}
      ${row("Active until", until)}
      ${row("Order ID", input.orderId)}
      ${row("Payment ID", input.paymentId)}
    </table>`;

  return {
    subject,
    text,
    html: shell({
      heading: "Payment received",
      innerHtml,
      cta: { label: "Manage subscription", url: input.settingsUrl },
      footnoteHtml: "You are receiving this transactional email because you purchased a TopicPulse subscription. Keep it for your records.",
    }),
  };
}

export function renewalReminderEmail(input: {
  name: string;
  planName: string;
  priceInr: number;
  renewsAt: number;
  daysLeft: number;
  settingsUrl: string;
}): EmailContent {
  const amount = formatInr(input.priceInr);
  const until = formatDate(input.renewsAt);
  const subject = `Your TopicPulse ${input.planName} plan ends in ${input.daysLeft} day${input.daysLeft === 1 ? "" : "s"}`;
  const text = [
    `Hi ${input.name},`,
    "",
    `Your TopicPulse ${input.planName} plan is active until ${until}. TopicPulse does not auto-charge your card — renew manually to keep real-time alerts, push notifications, email alerts, holdings and keyword tracking.`,
    "",
    `${input.planName}: ${amount} for 30 days`,
    `Renew: ${input.settingsUrl}`,
    "",
    "If you do not renew, your account will automatically switch to the free Starter plan when the period ends. Your watchlist and data are kept.",
    "",
    "— TopicPulse",
  ].join("\n");

  const innerHtml = `
    ${p(`Hi ${esc(input.name)},`)}
    ${p(`Your <strong>TopicPulse ${esc(input.planName)}</strong> plan is active until <strong>${esc(until)}</strong>. Renew before then to keep real-time alerts, push and email delivery, holdings insights and keyword tracking.`)}
    <div style="margin:14px 0 0 0;padding:14px 16px;border-radius:12px;background-color:#fffbeb;border:1px solid #fde68a;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:#92400e;">We do not auto-charge your card. Renew manually: <strong>${esc(input.planName)} · ${esc(amount)} / 30 days</strong>.</p>
    </div>
    ${p("If you do not renew, your account switches to the free Starter plan when the period ends — 15-minute delayed alerts, 3 topics, no push/email. Your data is kept.")}`;

  return {
    subject,
    text,
    html: shell({
      heading: `Your plan ends in ${input.daysLeft} day${input.daysLeft === 1 ? "" : "s"}`,
      innerHtml,
      cta: { label: "Renew my plan", url: input.settingsUrl },
      footnoteHtml: "You are receiving this service email because you have an active paid TopicPulse plan.",
    }),
  };
}

export function welcomeEmail(input: {
  name: string;
  setupUrl: string;
  dashboardUrl: string;
  trialDays?: number;
  upgradeUrl?: string;
}): EmailContent {
  const trialDays = input.trialDays ?? 0;
  const trialNote = trialDays > 0 ? `Your ${trialDays}-day Pro trial is active` : "Your account is ready";
  const subject = trialDays > 0 ? `Welcome to TopicPulse — your ${trialDays}-day Pro trial is active` : "Welcome to TopicPulse — set up your first alert";
  const text = [
    `Hi ${input.name},`,
    "",
    `Welcome to TopicPulse. ${trialNote} — real-time alerts, browser push, email alerts, holdings insights and keyword tracking are unlocked until the trial ends. No card was needed to start.`,
    "",
    "Here is how to get value in under two minutes:",
    "",
    "1. Pick the topics you care about (gold, crude, Nifty, TCS, RBI policy and more).",
    "2. Add holdings to see how each story flows into your portfolio.",
    "3. Turn on browser push so real-time alerts reach you the moment a story breaks.",
    "",
    `Finish setup: ${input.setupUrl}`,
    `Open your dashboard: ${input.dashboardUrl}`,
    ...(trialDays > 0 ? ["", `Keep Pro after the trial (₹299/month): ${input.upgradeUrl ?? input.dashboardUrl}`] : []),
    "",
    "TopicPulse is an information tool, not investment advice. Markets involve risk.",
    "",
    "— TopicPulse",
  ].join("\n");

  const innerHtml = `
    ${p(`Hi ${esc(input.name)},`)}
    ${trialDays > 0 ? p(`Welcome to <strong>TopicPulse</strong>. Your <strong>${trialDays}-day Pro trial</strong> is active — real-time alerts, browser push, email alerts, holdings insights and keyword tracking are unlocked. No card was needed to start.`) : p("Welcome to <strong>TopicPulse</strong>. Here is how to get your first useful alert in under two minutes:")}
    <ol style="margin:0 0 6px 0;padding-left:20px;font-size:14px;line-height:1.7;color:#374151;">
      <li>Pick the topics you care about — gold, crude, Nifty, TCS, RBI policy and more.</li>
      <li>Add holdings to see how each story flows into your portfolio.</li>
      <li>Turn on browser push so real-time alerts reach you the moment news breaks.</li>
    </ol>`;

  return {
    subject,
    text,
    html: shell({
      heading: trialDays > 0 ? `Welcome — your ${trialDays}-day Pro trial is active` : "Welcome to TopicPulse",
      innerHtml,
      cta: { label: "Set up my watchlist", url: input.setupUrl },
      extraHtml:
        trialDays > 0
          ? `Prefer to explore first? <a href="${esc(input.dashboardUrl)}" style="color:#2563eb;">Open your dashboard</a>. Keep Pro after the trial: <a href="${esc(input.upgradeUrl ?? input.dashboardUrl)}" style="color:#2563eb;">see pricing</a>.`
          : `Prefer to explore first? <a href="${esc(input.dashboardUrl)}" style="color:#2563eb;">Open your dashboard</a>.`,
      footnoteHtml: "You are receiving this email because you created a TopicPulse account. TopicPulse is an information tool, not investment advice.",
    }),
  };
}

export function trialEndingEmail(input: {
  name: string;
  hoursLeft: number;
  trialEndsAt: number;
  upgradeUrl: string;
}): EmailContent {
  const until = formatDate(input.trialEndsAt);
  const hours = Math.max(1, input.hoursLeft);
  const unit = hours === 1 ? "hour" : "hours";
  const subject = `Your TopicPulse Pro trial ends in ${hours} ${unit}`;
  const text = [
    `Hi ${input.name},`,
    "",
    `Your TopicPulse Pro trial ends in ${hours} ${unit} (${until}).`,
    "",
    "When it ends, your account moves to the free Starter plan: alerts arrive 15 minutes after publication, 3 watchlist topics, no browser push or email alerts, and holdings and keyword tracking pause. Your watchlist and data are kept.",
    "",
    "Keep Pro — ₹299/month for real-time alerts, browser push, email alerts, holdings insights and keyword tracking:",
    input.upgradeUrl,
    "",
    "— TopicPulse",
  ].join("\n");

  const innerHtml = `
    ${p(`Hi ${esc(input.name)},`)}
    ${p(`Your <strong>TopicPulse Pro trial</strong> ends in <strong>${hours} ${unit}</strong> (${esc(until)}).`)}
    <div style="margin:14px 0 0 0;padding:14px 16px;border-radius:12px;background-color:#fffbeb;border:1px solid #fde68a;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:#92400e;">When the trial ends, your account moves to the free Starter plan — 15-minute delayed alerts, 3 topics, no push or email, holdings and keywords paused. Your watchlist and data are kept.</p>
    </div>
    ${p("Keep real-time alerts, browser push, email alerts, holdings insights and keyword tracking for <strong>₹299/month</strong>.")}`;

  return {
    subject,
    text,
    html: shell({
      heading: `Your Pro trial ends in ${hours} ${unit}`,
      innerHtml,
      cta: { label: "Keep Pro — ₹299/month", url: input.upgradeUrl },
      footnoteHtml: "You are receiving this service email because your TopicPulse Pro trial is ending.",
    }),
  };
}
