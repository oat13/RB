CREATE TABLE `line_groups` (
	`gid` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`label` text NOT NULL,
	`legacy` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `line_groups_key_unique` ON `line_groups` (`key`);
--> statement-breakpoint
INSERT INTO line_groups(gid,key,label,legacy) SELECT gid,lower(hex(randomblob(16))),label,1 FROM line_setup WHERE gid IS NOT NULL AND label IS NOT NULL;
