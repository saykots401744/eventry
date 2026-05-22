export type UserRole = "super_admin" | "organizer" | "attendee" | "staff";
export type OrgMemberRole = "owner" | "admin" | "member" | "staff";
export type EventStatus = "draft" | "published" | "cancelled" | "completed" | "archived";
export type EventVisibility = "public" | "unlisted" | "private";
export type OrderStatus =
  | "pending"
  | "awaiting_payment"
  | "completed"
  | "cancelled"
  | "refunded"
  | "partially_refunded";
export type TicketStatus = "active" | "checked_in" | "cancelled" | "transferred" | "refunded";
export type AvailabilityStatus = "available" | "low_stock" | "sold_out";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  headline: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  role: UserRole;
  is_public: boolean;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  paypal_merchant_id: string | null;
  paypal_account_status: "pending" | "active" | "restricted" | "rejected";
  paypal_charges_enabled: boolean;
  paypal_payouts_enabled: boolean;
  platform_fee_percent: number;
  email: string | null;
  phone: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrgMemberRole;
  created_at: string;
  profiles?: Profile;
  organizations?: Organization;
}

export interface Event {
  id: string;
  organization_id: string;
  slug: string;
  title: string;
  description: string | null;
  short_description: string | null;
  cover_image_url: string | null;
  venue_name: string | null;
  venue_address: string | null;
  venue_city: string | null;
  venue_state: string | null;
  venue_country: string;
  venue_lat: number | null;
  venue_lng: number | null;
  venue_map_url: string | null;
  is_virtual: boolean;
  virtual_url: string | null;
  virtual_platform: "zoom" | "meet" | "teams" | "custom" | null;
  starts_at: string;
  ends_at: string;
  timezone: string;
  status: EventStatus;
  visibility: EventVisibility;
  capacity: number | null;
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  waitlist_enabled: boolean;
  refund_policy: string | null;
  tags: string[] | null;
  seo_title: string | null;
  seo_description: string | null;
  is_featured: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  organizations?: Organization;
}

export interface TicketTier {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  quantity_total: number | null;
  quantity_sold: number;
  quantity_reserved: number;
  max_per_order: number;
  min_per_order: number;
  sales_start_at: string | null;
  sales_end_at: string | null;
  is_visible: boolean;
  is_transferable: boolean;
  perks: string[] | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
  quantity_available?: number | null;
  availability_status?: AvailabilityStatus;
}

export interface Order {
  id: string;
  event_id: string;
  user_id: string;
  promo_code_id: string | null;
  status: OrderStatus;
  subtotal_cents: number;
  discount_cents: number;
  platform_fee_cents: number;
  payment_fee_cents: number;
  total_cents: number;
  currency: string;
  paypal_order_id: string | null;
  paypal_capture_id: string | null;
  paypal_transfer_id: string | null;
  metadata: Record<string, unknown>;
  expires_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  events?: Event;
}

export interface Ticket {
  id: string;
  order_id: string;
  event_id: string;
  ticket_tier_id: string;
  user_id: string;
  qr_token: string;
  status: TicketStatus;
  attendee_name: string | null;
  attendee_email: string | null;
  seat_number: string | null;
  badge_printed_at: string | null;
  checked_in_at: string | null;
  checked_in_by: string | null;
  transferred_to: string | null;
  transferred_at: string | null;
  price_paid_cents: number;
  created_at: string;
  updated_at: string;
  ticket_tiers?: TicketTier;
  events?: Event;
  profiles?: Profile;
}

export interface Speaker {
  id: string;
  event_id: string;
  profile_id: string | null;
  name: string;
  title: string | null;
  company: string | null;
  bio: string | null;
  avatar_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
  is_featured: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Track {
  id: string;
  event_id: string;
  name: string;
  color: string;
  location: string | null;
  sort_order: number;
  created_at: string;
}

export interface Session {
  id: string;
  event_id: string;
  track_id: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  location: string | null;
  session_type: "talk" | "workshop" | "panel" | "break" | "networking" | "keynote";
  virtual_url: string | null;
  recording_url: string | null;
  capacity: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  tracks?: Track;
  session_speakers?: { speaker_id: string; role: string; speakers: Speaker }[];
}

export interface PromoCode {
  id: string;
  event_id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_uses: number | null;
  uses_count: number;
  max_uses_per_user: number | null;
  applicable_tier_ids: string[] | null;
  valid_from: string | null;
  valid_until: string | null;
  minimum_order_cents: number;
  created_at: string;
}

export interface Announcement {
  id: string;
  event_id: string;
  created_by: string;
  title: string;
  content: string;
  type: "info" | "warning" | "urgent";
  send_push: boolean;
  sent_at: string | null;
  created_at: string;
}

export interface Question {
  id: string;
  event_id: string;
  session_id: string | null;
  user_id: string;
  content: string;
  status: "pending" | "approved" | "answered" | "rejected";
  upvote_count: number;
  answered_at: string | null;
  is_anonymous: boolean;
  created_at: string;
  profiles?: Profile;
}

export interface Poll {
  id: string;
  event_id: string;
  session_id: string | null;
  created_by: string;
  question: string;
  status: "draft" | "active" | "closed";
  ends_at: string | null;
  show_results: boolean;
  created_at: string;
  poll_options?: PollOption[];
}

export interface PollOption {
  id: string;
  poll_id: string;
  text: string;
  sort_order: number;
  _count?: number;
}

export interface AnalyticsSnapshot {
  id: string;
  event_id: string;
  snapshot_date: string;
  tickets_sold: number;
  tickets_checked_in: number;
  gross_revenue_cents: number;
  net_revenue_cents: number;
  page_views: number;
  registrations_by_tier: Record<string, number>;
  created_at: string;
}
