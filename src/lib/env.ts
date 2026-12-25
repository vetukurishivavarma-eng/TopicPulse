function str(name: string, fallback = ""): string {
  const value = process.env[name];
  return value === undefined ? fallback : value.trim();
}

function num(name: string, fallback: number): number {
  const parsed = Number(str(name));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function numZeroAllowed(name: string, fallback: number): number {
  const raw = str(name);
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const value = str(name).toLowerCase();
  if (!value) return fallback;
  return value === "true" || value === "1" || value === "yes";
}

const nodeEnv = str("NODE_ENV", "development");
const demoDefault = nodeEnv !== "production";

export const env = {
  nodeEnv,
  isProd: nodeEnv === "production",
  appUrl: str("APP_URL", "http://localhost:3000").replace(/\/+$/, ""),
  dbPath: str("DB_PATH", "data/topicpulse.db"),
  demoMode: bool("DEMO_MODE", demoDefault),
  cronSecret: str("CRON_SECRET"),
  redisUrl: str("REDIS_URL"),
  sessionDays: num("SESSION_DAYS", 30),
  trialDays: Math.min(90, Math.floor(numZeroAllowed("TRIAL_DAYS", 7))),
  vapidPublicKey: str("VAPID_PUBLIC_KEY"),
  vapidPrivateKey: str("VAPID_PRIVATE_KEY"),
  vapidSubject: str("VAPID_SUBJECT", "mailto:alerts@topicpulse.app"),
  resendApiKey: str("RESEND_API_KEY"),
  emailFrom: str("EMAIL_FROM", "TopicPulse <alerts@topicpulse.app>"),
  paymentsMode: str("PAYMENTS_MODE", "demo") === "razorpay" ? "razorpay" : "demo",
  allowDemoPayments: (nodeEnv !== "production" || bool("ALLOW_DEMO_PAYMENTS", false)) as boolean,
  razorpayKeyId: str("RAZORPAY_KEY_ID"),
  razorpayKeySecret: str("RAZORPAY_KEY_SECRET"),
  razorpayWebhookSecret: str("RAZORPAY_WEBHOOK_SECRET"),
  quoteIntervalSec: num("QUOTE_INTERVAL_SEC", 60),
  feedIntervalSec: num("FEED_INTERVAL_SEC", 180),
  trustProxy: bool("TRUST_PROXY", false),
  openaiApiKey: str("OPENAI_API_KEY"),
  openaiBaseUrl: str("OPENAI_BASE_URL", "https://api.openai.com/v1"),
  openaiModel: str("OPENAI_MODEL", "gpt-4o-mini"),
} as const;

export const razorpayReady = (): boolean =>
  env.paymentsMode === "razorpay" && Boolean(env.razorpayKeyId && env.razorpayKeySecret);
