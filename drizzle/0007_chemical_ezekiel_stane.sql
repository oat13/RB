CREATE TABLE `line_delivery` (
	`task` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`status` text NOT NULL,
	`stamp` integer NOT NULL,
	`requestId` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `line_setup` (
	`id` integer PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL,
	`bot` text NOT NULL,
	`gid` text,
	`label` text,
	`pair` text,
	`until` integer,
	`enabled` integer NOT NULL
);
