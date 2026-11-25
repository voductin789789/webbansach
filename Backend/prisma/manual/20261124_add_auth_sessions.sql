ALTER TABLE `users` ADD COLUMN `lockedAt` DATETIME(3) NULL;

CREATE TABLE `auth_sessions` (
  `id` CHAR(36) NOT NULL,
  `userId` INTEGER NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `auth_sessions_userId_idx` (`userId`),
  INDEX `auth_sessions_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `auth_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
