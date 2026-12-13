CREATE TABLE `hetzner_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`sealed_token` text,
	`token_hint` text NOT NULL,
	`created_at` text NOT NULL,
	`last_active_at` text NOT NULL,
	`purged_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `hetzner_connections_user_id_idx` ON `hetzner_connections` (`user_id`);