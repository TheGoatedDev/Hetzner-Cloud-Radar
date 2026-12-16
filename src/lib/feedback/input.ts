import { z } from "zod";

/** Emails that link to /feedback, passed as `?from=`. */
export const feedbackSources = [
    "restock",
    "snipe_fulfilled",
    "dispatch_footer",
] as const;
export type FeedbackSource = (typeof feedbackSources)[number];

const optionalText = (max: number, message: string) =>
    z
        .string()
        .trim()
        .max(max, message)
        .optional()
        .transform((v) => (v ? v : undefined));

// Restock context from the email link; shown in Discord only.
const code = z
    .string()
    .regex(/^[a-z0-9-]{1,32}$/i)
    .optional()
    .catch(undefined);

export const feedbackSchema = z.object({
    key: z.string().optional(),
    rating: z.number().int().min(1).max(5),
    note: optionalText(1000, "Keep the note under 1000 characters."),
    displayName: optionalText(40, "Keep the name under 40 characters."),
    public: z.boolean(),
    // Unknown or missing source still counts as feedback, just untagged.
    from: z.enum(feedbackSources).optional().catch(undefined),
    serverType: code,
    region: code,
});

export type FeedbackRequest = z.infer<typeof feedbackSchema>;
