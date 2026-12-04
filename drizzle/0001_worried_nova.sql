CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int,
	`title` varchar(180) NOT NULL,
	`type` enum('Recap','Subtitle','Voice-over','Short','Story') NOT NULL DEFAULT 'Recap',
	`status` enum('Ready','Processing','Draft','Exported') NOT NULL DEFAULT 'Draft',
	`sourceFileName` varchar(255),
	`sourceStorageKey` varchar(512),
	`prompt` text,
	`script` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`)
);
