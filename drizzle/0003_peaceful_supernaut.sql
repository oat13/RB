CREATE TABLE `gmail` (
	`id` integer PRIMARY KEY NOT NULL,
	`endpoint` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `invitations` ADD `person` integer;--> statement-breakpoint
ALTER TABLE `invitations` ADD `delivery` text;