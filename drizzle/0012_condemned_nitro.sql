CREATE TABLE `line_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`label` text NOT NULL,
	`message` text NOT NULL,
	`received` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`task` integer,
	`actor` text,
	`decided` integer
);
--> statement-breakpoint
ALTER TABLE `line_groups` ADD `intake` integer DEFAULT 0 NOT NULL;