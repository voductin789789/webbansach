ALTER TABLE `orders` ADD COLUMN `totalPriceExact` DECIMAL(24, 3) NULL;
ALTER TABLE `order_items` ADD COLUMN `priceExact` DECIMAL(24, 3) NULL;
