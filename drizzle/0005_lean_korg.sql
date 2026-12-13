CREATE TABLE `hosted_snipe_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`snipe_id` text NOT NULL,
	`kind` text NOT NULL,
	`candidate` text,
	`server_name` text,
	`server_id` integer,
	`detail` text,
	`at` text NOT NULL,
	FOREIGN KEY (`snipe_id`) REFERENCES `hosted_snipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `hosted_snipe_events_snipe_id_idx` ON `hosted_snipe_events` (`snipe_id`,`at`);--> statement-breakpoint
CREATE TABLE `hosted_snipes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`connection_id` text NOT NULL,
	`name` text NOT NULL,
	`count` integer NOT NULL,
	`config` text NOT NULL,
	`sealed_user_data` text,
	`dry_run` integer DEFAULT false NOT NULL,
	`status` text NOT NULL,
	`status_reason` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`connection_id`) REFERENCES `hetzner_connections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `hosted_snipes_user_id_idx` ON `hosted_snipes` (`user_id`);--> statement-breakpoint
CREATE INDEX `hosted_snipes_status_idx` ON `hosted_snipes` (`status`);