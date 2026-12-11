-- DropIndex
DROP INDEX `outbox_events_processedAt_id_idx` ON `outbox_events`;

-- AlterTable
ALTER TABLE `outbox_events` ADD COLUMN `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- CreateIndex
CREATE INDEX `outbox_events_processedAt_availableAt_idx` ON `outbox_events`(`processedAt`, `availableAt`);
