CREATE TABLE `invitations` (
	`email` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`level` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_id_unique` ON `invitations` (`id`);