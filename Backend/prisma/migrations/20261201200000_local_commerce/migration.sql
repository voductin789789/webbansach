-- AlterTable
ALTER TABLE `contact_messages` ADD COLUMN `customerId` INTEGER NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `shippingFee` DECIMAL(24, 3) NOT NULL DEFAULT 0,
    ADD COLUMN `subtotalExact` DECIMAL(24, 3) NULL,
    ADD COLUMN `voucherCode` VARCHAR(32) NULL,
    ADD COLUMN `voucherDiscount` DECIMAL(24, 3) NOT NULL DEFAULT 0,
    ADD COLUMN `voucherId` INTEGER NULL;

-- CreateTable
CREATE TABLE `shipping_addresses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `recipientName` VARCHAR(191) NOT NULL,
    `recipientPhone` VARCHAR(10) NOT NULL,
    `shippingAddress` VARCHAR(191) NOT NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,

    INDEX `shipping_addresses_userId_id_idx`(`userId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `vouchers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(32) NOT NULL,
    `kind` ENUM('FIXED', 'PERCENT') NOT NULL,
    `value` INTEGER NOT NULL,
    `minimumSubtotal` INTEGER NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usageLimit` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `vouchers_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `contact_messages_customerId_id_idx` ON `contact_messages`(`customerId`, `id`);

-- CreateIndex
CREATE INDEX `orders_voucherId_orderStatus_userId_idx` ON `orders`(`voucherId`, `orderStatus`, `userId`);

-- CreateIndex
CREATE INDEX `orders_createdAt_idx` ON `orders`(`createdAt`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_voucherId_fkey` FOREIGN KEY (`voucherId`) REFERENCES `vouchers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contact_messages` ADD CONSTRAINT `contact_messages_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shipping_addresses` ADD CONSTRAINT `shipping_addresses_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

