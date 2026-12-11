-- AlterTable
ALTER TABLE `institutions` ADD COLUMN `ownerUpdatedAt` DATETIME(3) NULL,
    ADD COLUMN `submittedAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `ownership_claims` ADD COLUMN `reviewNote` VARCHAR(500) NULL,
    ADD COLUMN `role` ENUM('OWNER', 'MANAGER') NOT NULL DEFAULT 'OWNER';

-- CreateIndex
CREATE INDEX `institutions_submittedAt_idx` ON `institutions`(`submittedAt`);
