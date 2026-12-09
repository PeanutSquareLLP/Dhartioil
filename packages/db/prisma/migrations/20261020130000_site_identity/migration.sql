-- Singleton site identity overrides (WordPress-style branding settings).
CREATE TABLE `site_identity` (
    `id` VARCHAR(191) NOT NULL,
    `siteTitle` VARCHAR(200) NULL,
    `tagline` VARCHAR(300) NULL,
    `logoUrl` VARCHAR(500) NULL,
    `footerLogoUrl` VARCHAR(500) NULL,
    `faviconUrl` VARCHAR(500) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
