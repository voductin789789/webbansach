ALTER TABLE `books`
    ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `isbn` VARCHAR(13) NULL;

CREATE TABLE `book_images` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `bookId` INTEGER NOT NULL,
    `url` VARCHAR(191) NOT NULL,
    `thumbnailUrl` VARCHAR(191) NULL,
    `alt` VARCHAR(191) NULL,
    `sourceUrl` VARCHAR(512) NULL,
    `rights` VARCHAR(191) NULL,
    `contentHash` CHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `book_images_bookId_url_key`(`bookId`, `url`),
    UNIQUE INDEX `book_images_bookId_contentHash_key`(`bookId`, `contentHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `book_images` ADD CONSTRAINT `book_images_bookId_fkey`
    FOREIGN KEY (`bookId`) REFERENCES `books`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO `book_images` (`bookId`, `url`)
SELECT `id`, `coverImage` FROM `books` WHERE NULLIF(TRIM(`coverImage`), '') IS NOT NULL;
