-- AlterTable
ALTER TABLE `orders` ADD COLUMN `carrierId` VARCHAR(191) NULL,
    ADD COLUMN `carrierPaid` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `clientPaid` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `carriers` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `type` ENUM('COMPANY', 'PERSON') NOT NULL DEFAULT 'COMPANY',
    `phone` VARCHAR(30) NULL,
    `servesAbidjan` BOOLEAN NOT NULL DEFAULT true,
    `servesDakar` BOOLEAN NOT NULL DEFAULT false,
    `notes` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_carrierId_idx` ON `orders`(`carrierId`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_carrierId_fkey` FOREIGN KEY (`carrierId`) REFERENCES `carriers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

