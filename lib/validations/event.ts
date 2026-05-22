import { z } from "zod";

export const eventSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  short_description: z.string().max(300).optional().or(z.literal("")),
  description: z.string().optional().or(z.literal("")),
  venue_name: z.string().optional().or(z.literal("")),
  venue_address: z.string().optional().or(z.literal("")),
  venue_city: z.string().optional().or(z.literal("")),
  venue_state: z.string().optional().or(z.literal("")),
  venue_country: z.string().default("US"),
  is_virtual: z.boolean().default(false),
  virtual_url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  virtual_platform: z.enum(["zoom", "meet", "teams", "custom"]).optional(),
  starts_at: z.string().min(1, "Start date is required"),
  ends_at: z.string().min(1, "End date is required"),
  timezone: z.string().default("UTC"),
  status: z.enum(["draft", "published"]).default("draft"),
  visibility: z.enum(["public", "unlisted", "private"]).default("public"),
  capacity: z.number().int().positive().optional().nullable(),
  waitlist_enabled: z.boolean().default(true),
  registration_opens_at: z.string().optional().or(z.literal("")),
  registration_closes_at: z.string().optional().or(z.literal("")),
  refund_policy: z.string().optional().or(z.literal("")),
  tags: z.array(z.string()).optional(),
  seo_title: z.string().max(70).optional().or(z.literal("")),
  seo_description: z.string().max(160).optional().or(z.literal("")),
});

export type EventFormValues = z.infer<typeof eventSchema>;
