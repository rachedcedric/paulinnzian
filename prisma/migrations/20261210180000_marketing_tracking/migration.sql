-- AlterTable
ALTER TABLE `orders` ADD COLUMN `purchaseSentAt` DATETIME(3) NULL;

-- Orders that exist before this release are never reported to the ad platforms.
UPDATE `orders` SET `purchaseSentAt` = `createdAt`;

-- CreateTable
CREATE TABLE `integration_secrets` (
    `key` VARCHAR(50) NOT NULL,
    `value` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_events` (
    `id` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(10) NOT NULL,
    `action` VARCHAR(10) NOT NULL,
    `origin` VARCHAR(10) NOT NULL,
    `status` VARCHAR(10) NOT NULL,
    `httpStatus` INTEGER NULL,
    `error` VARCHAR(300) NULL,
    `orderRef` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `marketing_events_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
