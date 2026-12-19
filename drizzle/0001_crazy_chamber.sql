CREATE TABLE `accounts` (
	`uid` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`level` text DEFAULT 'member' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `principal` (
	`id` integer PRIMARY KEY NOT NULL,
	`uid` text NOT NULL
);
