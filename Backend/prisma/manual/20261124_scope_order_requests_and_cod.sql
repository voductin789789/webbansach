ALTER TABLE `orders`
  ADD COLUMN `requestHash` CHAR(64) NULL,
  ADD COLUMN `codCollectedAt` DATETIME(3) NULL,
  ADD COLUMN `codCollectedById` INTEGER NULL,
  ADD UNIQUE INDEX `orders_userId_clientRequestId_key` (`userId`, `clientRequestId`),
  DROP INDEX `orders_clientRequestId_key`;
