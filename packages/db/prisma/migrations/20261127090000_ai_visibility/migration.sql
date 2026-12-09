-- AI visibility plugin: buyer prompts, daily runs and per-engine answers.
CREATE TABLE `ai_prompts` (
    `id` VARCHAR(191) NOT NULL,
    `text` VARCHAR(500) NOT NULL,
    `topic` VARCHAR(60) NOT NULL DEFAULT 'General',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ai_prompts_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ai_runs` (
    `id` VARCHAR(191) NOT NULL,
    `trigger` VARCHAR(16) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'running',
    `answerCount` INTEGER NOT NULL DEFAULT 0,
    `errorCount` INTEGER NOT NULL DEFAULT 0,
    `message` TEXT NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,

    INDEX `ai_runs_startedAt_idx`(`startedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ai_answers` (
    `id` VARCHAR(191) NOT NULL,
    `runId` VARCHAR(191) NOT NULL,
    `promptId` VARCHAR(191) NOT NULL,
    `engine` VARCHAR(24) NOT NULL,
    `runDate` VARCHAR(10) NOT NULL,
    `status` VARCHAR(8) NOT NULL,
    `answerText` MEDIUMTEXT NULL,
    `error` TEXT NULL,
    `mentioned` BOOLEAN NOT NULL DEFAULT false,
    `ourRank` INTEGER NULL,
    `ourCited` BOOLEAN NOT NULL DEFAULT false,
    `brands` JSON NULL,
    `citations` JSON NULL,
    `latencyMs` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ai_answers_runDate_engine_idx`(`runDate`, `engine`),
    INDEX `ai_answers_runId_idx`(`runId`),
    UNIQUE INDEX `ai_answers_promptId_engine_runDate_key`(`promptId`, `engine`, `runDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ai_answers` ADD CONSTRAINT `ai_answers_runId_fkey` FOREIGN KEY (`runId`) REFERENCES `ai_runs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ai_answers` ADD CONSTRAINT `ai_answers_promptId_fkey` FOREIGN KEY (`promptId`) REFERENCES `ai_prompts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
