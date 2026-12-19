CREATE TABLE `job_cards` (
	`task` integer PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`team` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `job_cards_code_unique` ON `job_cards` (`code`);