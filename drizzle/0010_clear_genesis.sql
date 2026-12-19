CREATE TABLE `challenges` (
	`subject` text PRIMARY KEY NOT NULL,
	`proof` text NOT NULL,
	`expires` integer NOT NULL,
	`tries` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `factors` (
	`uid` text PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL,
	`step` integer NOT NULL,
	`recovery` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `history` (
	`id` integer PRIMARY KEY NOT NULL,
	`stamp` integer NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`detail` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `snapshots` (
	`revision` integer PRIMARY KEY NOT NULL,
	`stamp` integer NOT NULL,
	`content` text NOT NULL
);
