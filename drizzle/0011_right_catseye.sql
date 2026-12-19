CREATE TABLE `direct_line` (
	`person` integer PRIMARY KEY NOT NULL,
	`binding` text NOT NULL,
	`pair` text,
	`expires` integer NOT NULL,
	`recipient` text,
	`peer` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `direct_line_pair_unique` ON `direct_line` (`pair`);--> statement-breakpoint
CREATE UNIQUE INDEX `direct_line_peer_unique` ON `direct_line` (`peer`);