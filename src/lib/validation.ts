import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Enter your email address.")
  .max(254, "Email address is too long.")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address.")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.")
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: "Password must include at least one letter and one number.",
  });

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(60, "Name is too long."),
  email: emailSchema,
  password: passwordSchema,
  plan: z.enum(["free", "pro", "elite"]).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, "This reset link is invalid. Request a new one.").max(256, "This reset link is invalid."),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
});

export const accountUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    timezone: z.string().trim().min(2).max(64),
    notifyPush: z.boolean(),
    notifyEmail: z.boolean(),
    notifyInapp: z.boolean(),
    minImpact: z.enum(["low", "medium", "high"]),
    onboarded: z.boolean(),
  })
  .partial();

export const watchlistAddSchema = z.object({
  topicId: z.string().trim().min(1).max(40),
});

export const holdingCreateSchema = z.object({
  topicId: z.string().trim().min(1).max(40),
  quantity: z.coerce.number().positive("Quantity must be positive.").max(1_000_000_000),
  avgPrice: z.coerce.number().positive("Average price must be positive.").max(10_000_000),
});

export const holdingUpdateSchema = z.object({
  quantity: z.coerce.number().positive().max(1_000_000_000).optional(),
  avgPrice: z.coerce.number().positive().max(10_000_000).optional(),
});

export const keywordCreateSchema = z.object({
  keyword: z
    .string()
    .trim()
    .min(2, "Keyword must be at least 2 characters.")
    .max(40, "Keyword must be at most 40 characters.")
    .regex(/^[A-Za-z0-9 &.\-]+$/, "Use letters, numbers, spaces, &, . or - only.")
    .transform((value) => value.toLowerCase()),
});

export const checkoutSchema = z.object({
  plan: z.enum(["pro", "elite"]),
});

export const verifyPaymentSchema = z.object({
  plan: z.enum(["pro", "elite"]),
  orderId: z.string().trim().min(3).max(160),
  paymentId: z.string().trim().min(3).max(160).optional(),
  signature: z.string().trim().min(10).max(256).optional(),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().trim().url().max(1024).startsWith("https://", "Push endpoint must use HTTPS."),
  keys: z.object({
    p256dh: z.string().trim().min(10).max(512),
    auth: z.string().trim().min(4).max(256),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().min(3).max(1024),
});

export const alertQuerySchema = z.object({
  filter: z.enum(["all", "unread", "high", "bullish", "bearish"]).default("all"),
  topic: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  before: z.coerce.number().int().positive().optional(),
});
