import {
    bigint,
    boolean,
    index,
    integer,
    jsonb,
    pgTable,
    primaryKey,
    text,
    timestamp,
} from "drizzle-orm/pg-core";

export const pollRuns = pgTable("poll_runs", {
    id: text("id").primaryKey(),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
    status: text("status", { enum: ["success", "failed"] }).notNull(),
    httpStatus: integer("http_status"),
    errorMessage: text("error_message"),
});

export const serverTypes = pgTable("server_types", {
    code: text("code").primaryKey(),
    hetznerId: bigint("hetzner_id", { mode: "number" }).notNull(),
    family: text("family").notNull(),
    cores: integer("cores").notNull(),
    memoryGb: integer("memory_gb").notNull(),
    diskGb: integer("disk_gb").notNull(),
    architecture: text("architecture").notNull(),
    raw: jsonb("raw").notNull().$type<Record<string, unknown>>(),
});

// Families found by the daily discovery cron that are not in SERVER_FAMILY_META. Copy is editable in the DB.
export const serverFamilies = pgTable("server_families", {
    id: text("id").primaryKey(),
    label: text("label").notNull(),
    kicker: text("kicker").notNull(),
    blurb: text("blurb").notNull(),
    discoveredAt: text("discovered_at").notNull(),
});

export const locations = pgTable("locations", {
    code: text("code").primaryKey(),
    apiName: text("api_name").notNull().unique(),
    city: text("city").notNull(),
    country: text("country").notNull(),
    networkZone: text("network_zone").notNull(),
    raw: jsonb("raw").notNull().$type<Record<string, unknown>>(),
});

// ponytail: observations dropped — history uses stock_events + current only

export const availabilityCurrent = pgTable(
    "availability_current",
    {
        serverTypeCode: text("server_type_code")
            .notNull()
            .references(() => serverTypes.code),
        locationCode: text("location_code")
            .notNull()
            .references(() => locations.code),
        observedAt: text("observed_at").notNull(),
        baseStatus: text("base_status", {
            enum: ["available", "sold-out", "not-offered", "unknown"],
        }).notNull(),
        displayStatus: text("display_status", {
            enum: [
                "available",
                "limited",
                "sold-out",
                "not-offered",
                "unknown",
            ],
        }).notNull(),
        apiAvailable: boolean("api_available"),
        apiRecommended: boolean("api_recommended"),
    },
    (table) => ({
        pk: primaryKey({
            columns: [table.serverTypeCode, table.locationCode],
        }),
    }),
);

export const dailyAvailabilityState = pgTable(
    "daily_availability_state",
    {
        dateUtc: text("date_utc").notNull(),
        serverTypeCode: text("server_type_code")
            .notNull()
            .references(() => serverTypes.code),
        locationCode: text("location_code")
            .notNull()
            .references(() => locations.code),
        sawAvailable: boolean("saw_available").notNull().default(false),
        sawSoldOut: boolean("saw_sold_out").notNull().default(false),
        pollCount: integer("poll_count").notNull().default(0),
    },
    (table) => ({
        pk: primaryKey({
            columns: [table.dateUtc, table.serverTypeCode, table.locationCode],
        }),
    }),
);

export const dailySupplyByFamily = pgTable(
    "daily_supply_by_family",
    {
        dateUtc: text("date_utc").notNull(),
        family: text("family").notNull(),
        available: integer("available").notNull().default(0),
        limited: integer("limited").notNull().default(0),
        soldOut: integer("sold_out").notNull().default(0),
    },
    (table) => ({
        pk: primaryKey({ columns: [table.dateUtc, table.family] }),
    }),
);

export const stockEvents = pgTable(
    "stock_events",
    {
        id: text("id").primaryKey(),
        observedAt: text("observed_at").notNull(),
        serverTypeCode: text("server_type_code").notNull(),
        locationCode: text("location_code").notNull(),
        baseStatus: text("base_status", {
            enum: ["available", "sold-out", "not-offered", "unknown"],
        }).notNull(),
        prevStatus: text("prev_status", {
            enum: ["available", "sold-out", "not-offered", "unknown"],
        }),
        previousSoldOutAt: text("previous_sold_out_at"),
    },
    (table) => ({
        observedAtIdx: index("stock_events_observed_at_idx").on(
            table.observedAt,
        ),
        cellObservedAtIdx: index("stock_events_cell_observed_at_idx").on(
            table.serverTypeCode,
            table.locationCode,
            table.observedAt,
        ),
    }),
);

export const marketingDispatchSends = pgTable("marketing_dispatch_sends", {
    dispatchId: text("dispatch_id").primaryKey(),
    eventState: text("event_state", {
        enum: ["ongoing-out", "resolved-restock", "ongoing-rollout"],
    }).notNull(),
    scope: text("scope").notNull(),
    status: text("status", { enum: ["sent", "failed", "skipped"] }).notNull(),
    recipientCount: integer("recipient_count").notNull().default(0),
    resendEmailIds: jsonb("resend_email_ids")
        .notNull()
        .default([])
        .$type<string[]>(),
    sentAt: text("sent_at"),
    errorMessage: text("error_message"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
});

// Better Auth core tables. Field names are Better Auth's; columns follow ours.
const ts = (name: string) =>
    timestamp(name, { withTimezone: true, mode: "date" });

export const user = pgTable("user", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
});

export const session = pgTable(
    "session",
    {
        id: text("id").primaryKey(),
        expiresAt: ts("expires_at").notNull(),
        token: text("token").notNull().unique(),
        createdAt: ts("created_at").notNull(),
        updatedAt: ts("updated_at").notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
    },
    (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
    "account",
    {
        id: text("id").primaryKey(),
        accountId: text("account_id").notNull(),
        providerId: text("provider_id").notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: ts("access_token_expires_at"),
        refreshTokenExpiresAt: ts("refresh_token_expires_at"),
        scope: text("scope"),
        password: text("password"),
        createdAt: ts("created_at").notNull(),
        updatedAt: ts("updated_at").notNull(),
    },
    (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
    "verification",
    {
        id: text("id").primaryKey(),
        identifier: text("identifier").notNull(),
        value: text("value").notNull(),
        expiresAt: ts("expires_at").notNull(),
        createdAt: ts("created_at").notNull(),
        updatedAt: ts("updated_at").notNull(),
    },
    (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** One user's sealed API token for one Hetzner project. */
export const hetznerConnections = pgTable(
    "hetzner_connections",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        // Null once purged; only the worker can open it.
        sealedToken: text("sealed_token"),
        tokenHint: text("token_hint").notNull(),
        createdAt: text("created_at").notNull(),
        // Last time a snipe on this connection was active; drives the idle purge.
        lastActiveAt: text("last_active_at").notNull(),
        purgedAt: text("purged_at"),
    },
    (t) => [index("hetzner_connections_user_id_idx").on(t.userId)],
);

export const HOSTED_SNIPE_STATUSES = [
    "checking",
    "watching",
    "invalid",
    "paused",
    "fulfilled",
    "cancelled",
] as const;
export type HostedSnipeStatus = (typeof HOSTED_SNIPE_STATUSES)[number];

/**
 * A Snipe Radar runs for a user. `config` is an hcloud-snipe Snipe minus user_data,
 * which is sealed separately because cloud-init often carries secrets.
 */
export const hostedSnipes = pgTable(
    "hosted_snipes",
    {
        id: text("id").primaryKey(),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        connectionId: text("connection_id")
            .notNull()
            .references(() => hetznerConnections.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        count: integer("count").notNull(),
        config: jsonb("config").notNull().$type<Record<string, unknown>>(),
        sealedUserData: text("sealed_user_data"),
        dryRun: boolean("dry_run").notNull().default(false),
        status: text("status", { enum: HOSTED_SNIPE_STATUSES }).notNull(),
        statusReason: text("status_reason"),
        createdAt: text("created_at").notNull(),
        updatedAt: text("updated_at").notNull(),
    },
    (t) => [
        index("hosted_snipes_user_id_idx").on(t.userId),
        index("hosted_snipes_status_idx").on(t.status),
        index("hosted_snipes_connection_status_idx").on(
            t.connectionId,
            t.status,
        ),
    ],
);

export const HOSTED_SNIPE_EVENT_KINDS = [
    "sighting",
    "claim",
    "lost_race",
    "invalid",
    "fulfilled",
    "fatal",
    "paused",
] as const;

export const hostedSnipeEvents = pgTable(
    "hosted_snipe_events",
    {
        id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
        snipeId: text("snipe_id")
            .notNull()
            .references(() => hostedSnipes.id, { onDelete: "cascade" }),
        kind: text("kind", { enum: HOSTED_SNIPE_EVENT_KINDS }).notNull(),
        candidate: text("candidate"),
        serverName: text("server_name"),
        serverId: bigint("server_id", { mode: "number" }),
        detail: text("detail"),
        at: text("at").notNull(),
    },
    (t) => [index("hosted_snipe_events_snipe_id_idx").on(t.snipeId, t.at)],
);

// One row per uploaded archive file: a table's rows for one UTC day, gzipped CSV in object storage.
export const dataArchives = pgTable(
    "data_archives",
    {
        tableName: text("table_name").notNull(),
        dateUtc: text("date_utc").notNull(),
        objectKey: text("object_key").notNull(),
        rowCount: integer("row_count").notNull(),
        bytes: integer("bytes").notNull(),
        createdAt: text("created_at").notNull(),
    },
    (table) => ({
        pk: primaryKey({ columns: [table.tableName, table.dateUtc] }),
    }),
);

// One review per email. Current fields are what the reviewer last sent; published_* is the
// copy you approved, which stays live while a newer revision waits.
export const feedback = pgTable("feedback", {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    rating: integer("rating").notNull(),
    note: text("note"),
    displayName: text("display_name"),
    public: boolean("public").notNull().default(false),
    rev: integer("rev").notNull().default(1),
    lastFrom: text("last_from"),
    serverType: text("server_type"),
    region: text("region"),
    approvedRev: integer("approved_rev"),
    rejectedRev: integer("rejected_rev"),
    publishedRating: integer("published_rating"),
    publishedNote: text("published_note"),
    publishedName: text("published_name"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});
