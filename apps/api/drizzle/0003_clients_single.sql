-- Il cliente diventa un'anagrafica unica: le "società del cliente" vengono assorbite dal cliente.
-- Va eseguita con foreign_keys disattivate (vedi runMigrations): la ricostruzione di `invoices`
-- altrimenti cancellerebbe a cascata voci e movimenti collegati.
ALTER TABLE `clients` ADD `vat_number` text;--> statement-breakpoint
UPDATE `clients` SET `vat_number` = (
	SELECT cc.`vat_number` FROM `client_companies` cc
	WHERE cc.`client_id` = `clients`.`id` AND cc.`vat_number` IS NOT NULL
	ORDER BY cc.`id` LIMIT 1
);--> statement-breakpoint
CREATE TABLE `__new_client_company_links` (
	`client_id` integer NOT NULL,
	`company_id` integer NOT NULL,
	PRIMARY KEY(`client_id`, `company_id`),
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
INSERT OR IGNORE INTO `__new_client_company_links`("client_id", "company_id")
	SELECT cc.`client_id`, l.`company_id` FROM `client_company_links` l
	INNER JOIN `client_companies` cc ON cc.`id` = l.`client_company_id`;--> statement-breakpoint
DROP TABLE `client_company_links`;--> statement-breakpoint
ALTER TABLE `__new_client_company_links` RENAME TO `client_company_links`;--> statement-breakpoint
CREATE TABLE `__new_invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_id` integer NOT NULL,
	`company_id` integer NOT NULL,
	`number` text NOT NULL,
	`date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`offer` text,
	`signed` integer DEFAULT false NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
INSERT INTO `__new_invoices`("id", "client_id", "company_id", "number", "date", "amount_cents", "offer", "signed", "notes", "created_at", "updated_at")
	SELECT i.`id`, cc.`client_id`, i.`company_id`, i.`number`, i.`date`, i.`amount_cents`, i.`offer`, i.`signed`, i.`notes`, i.`created_at`, i.`updated_at`
	FROM `invoices` i INNER JOIN `client_companies` cc ON cc.`id` = i.`client_company_id`;--> statement-breakpoint
DROP TABLE `invoices`;--> statement-breakpoint
ALTER TABLE `__new_invoices` RENAME TO `invoices`;--> statement-breakpoint
CREATE INDEX `invoices_client_idx` ON `invoices` (`client_id`);--> statement-breakpoint
CREATE INDEX `invoices_date_idx` ON `invoices` (`date`);--> statement-breakpoint
DROP TABLE `client_companies`;
