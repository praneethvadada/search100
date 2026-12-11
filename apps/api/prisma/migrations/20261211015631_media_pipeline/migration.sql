-- AlterTable
ALTER TABLE `institution_media` ADD COLUMN `byteSize` INTEGER NULL,
    ADD COLUMN `failureReason` VARCHAR(300) NULL,
    ADD COLUMN `originalName` VARCHAR(200) NULL,
    ADD COLUMN `processedAt` DATETIME(3) NULL,
    ADD COLUMN `uploadedById` INTEGER NULL;

-- CreateIndex
CREATE INDEX `institution_media_status_createdAt_idx` ON `institution_media`(`status`, `createdAt`);
