-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NULL,
    `email` VARCHAR(191) NOT NULL,
    `emailVerified` DATETIME(3) NULL,
    `image` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NULL,
    `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Account` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `providerAccountId` VARCHAR(191) NOT NULL,
    `refresh_token` TEXT NULL,
    `access_token` TEXT NULL,
    `expires_at` INTEGER NULL,
    `token_type` VARCHAR(191) NULL,
    `scope` VARCHAR(191) NULL,
    `id_token` TEXT NULL,
    `session_state` VARCHAR(191) NULL,

    UNIQUE INDEX `Account_provider_providerAccountId_key`(`provider`, `providerAccountId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Session` (
    `id` VARCHAR(191) NOT NULL,
    `sessionToken` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `expires` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Session_sessionToken_key`(`sessionToken`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VerificationToken` (
    `identifier` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `expires` DATETIME(3) NOT NULL,

    UNIQUE INDEX `VerificationToken_token_key`(`token`),
    UNIQUE INDEX `VerificationToken_identifier_token_key`(`identifier`, `token`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Category` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Category_slug_key`(`slug`),
    INDEX `Category_slug_idx`(`slug`),
    INDEX `Category_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Tag` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Tag_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PostCategory` (
    `postId` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NOT NULL,

    INDEX `PostCategory_categoryId_idx`(`categoryId`),
    PRIMARY KEY (`postId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PostTag` (
    `postId` VARCHAR(191) NOT NULL,
    `tagId` VARCHAR(191) NOT NULL,

    INDEX `PostTag_tagId_idx`(`tagId`),
    PRIMARY KEY (`postId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Post` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` VARCHAR(191) NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `scheduledPublishAt` DATETIME(3) NULL,
    `isSticky` BOOLEAN NOT NULL DEFAULT false,
    `visibilityPasswordHash` VARCHAR(191) NULL,
    `featuredImageUrl` VARCHAR(191) NULL,
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `authorId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Post_slug_key`(`slug`),
    INDEX `Post_slug_idx`(`slug`),
    INDEX `Post_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PostTranslation` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `excerpt` VARCHAR(191) NULL,
    `contentHtml` TEXT NULL,

    INDEX `PostTranslation_postId_idx`(`postId`),
    UNIQUE INDEX `PostTranslation_postId_locale_key`(`postId`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PostRevision` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `kind` ENUM('AUTOSAVE', 'MANUAL') NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `excerpt` VARCHAR(191) NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdById` VARCHAR(191) NULL,

    INDEX `PostRevision_postId_createdAt_idx`(`postId`, `createdAt` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Service` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `summary` VARCHAR(191) NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Service_slug_key`(`slug`),
    INDEX `Service_slug_idx`(`slug`),
    INDEX `Service_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeApp` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(191) NULL,
    `parentId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `KnowledgeApp_slug_key`(`slug`),
    INDEX `KnowledgeApp_slug_idx`(`slug`),
    INDEX `KnowledgeApp_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeSection` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `parentId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `KnowledgeSection_slug_key`(`slug`),
    INDEX `KnowledgeSection_slug_idx`(`slug`),
    INDEX `KnowledgeSection_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeArticle` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` TEXT NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `featuredImageUrl` VARCHAR(191) NULL,
    `seo` JSON NULL,
    `schema` JSON NULL,
    `readingTime` VARCHAR(191) NULL,
    `headings` JSON NULL,
    `primaryAppId` VARCHAR(191) NULL,
    `primarySectionId` VARCHAR(191) NULL,
    `authorId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `KnowledgeArticle_slug_key`(`slug`),
    INDEX `KnowledgeArticle_slug_idx`(`slug`),
    INDEX `KnowledgeArticle_status_idx`(`status`),
    INDEX `KnowledgeArticle_primaryAppId_idx`(`primaryAppId`),
    INDEX `KnowledgeArticle_primarySectionId_idx`(`primarySectionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeArticleApp` (
    `articleId` VARCHAR(191) NOT NULL,
    `appId` VARCHAR(191) NOT NULL,

    INDEX `KnowledgeArticleApp_appId_idx`(`appId`),
    PRIMARY KEY (`articleId`, `appId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeArticleSection` (
    `articleId` VARCHAR(191) NOT NULL,
    `sectionId` VARCHAR(191) NOT NULL,

    INDEX `KnowledgeArticleSection_sectionId_idx`(`sectionId`),
    PRIMARY KEY (`articleId`, `sectionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CaseStudy` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` VARCHAR(191) NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CaseStudy_slug_key`(`slug`),
    INDEX `CaseStudy_slug_idx`(`slug`),
    INDEX `CaseStudy_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Page` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `contentHtml` TEXT NULL,
    `contentJson` JSON NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Page_slug_key`(`slug`),
    INDEX `Page_slug_idx`(`slug`),
    INDEX `Page_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Testimonial` (
    `id` VARCHAR(191) NOT NULL,
    `quote` TEXT NOT NULL,
    `author` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NULL,
    `company` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Testimonial_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Client` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `logoUrl` VARCHAR(191) NULL,
    `website` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `seo` JSON NULL,
    `ai` JSON NULL,
    `schema` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Client_slug_key`(`slug`),
    INDEX `Client_slug_idx`(`slug`),
    INDEX `Client_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_posts` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `experience` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `requirements` JSON NOT NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `job_posts_slug_key`(`slug`),
    INDEX `job_posts_status_idx`(`status`),
    INDEX `job_posts_sortOrder_idx`(`sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Menu` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `items` JSON NOT NULL,
    `status` ENUM('DRAFT', 'PENDING', 'PRIVATE', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Menu_slug_key`(`slug`),
    INDEX `Menu_slug_idx`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MediaAsset` (
    `id` VARCHAR(191) NOT NULL,
    `url` VARCHAR(191) NOT NULL,
    `mime` VARCHAR(191) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `originalName` VARCHAR(191) NOT NULL,
    `alt` VARCHAR(191) NOT NULL DEFAULT '',
    `title` VARCHAR(191) NOT NULL DEFAULT '',
    `uploadedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MediaAsset_url_key`(`url`),
    INDEX `MediaAsset_createdAt_idx`(`createdAt`),
    INDEX `MediaAsset_mime_idx`(`mime`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_pipeline_runs` (
    `id` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `approvalFlags` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_agent_runs` (
    `id` VARCHAR(191) NOT NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `agentName` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'RUNNING', 'DONE', 'ERROR') NOT NULL DEFAULT 'PENDING',
    `inputJson` JSON NULL,
    `outputJson` JSON NULL,
    `errorLog` TEXT NULL,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `runAfter` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `triggeredById` VARCHAR(191) NULL,

    INDEX `smm_agent_runs_status_runAfter_idx`(`status`, `runAfter`),
    INDEX `smm_agent_runs_pipelineRunId_createdAt_idx`(`pipelineRunId`, `createdAt` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_agent_events` (
    `id` VARCHAR(191) NOT NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `agentName` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `payload` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_agent_events_pipelineRunId_createdAt_idx`(`pipelineRunId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_settings` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `smm_settings_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_research_briefs` (
    `id` VARCHAR(191) NOT NULL,
    `agentRunId` VARCHAR(191) NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `topic` VARCHAR(191) NOT NULL,
    `keywordsJson` JSON NULL,
    `seoScore` DOUBLE NULL,
    `sourceUrlsJson` JSON NULL,
    `summary` TEXT NULL,
    `status` ENUM('DRAFT', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_research_briefs_status_idx`(`status`),
    INDEX `smm_research_briefs_pipelineRunId_idx`(`pipelineRunId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_competitor_reports` (
    `id` VARCHAR(191) NOT NULL,
    `agentRunId` VARCHAR(191) NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `competitorHandle` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(191) NOT NULL,
    `analysisJson` JSON NULL,
    `viralPostsJson` JSON NULL,
    `hashtagsJson` JSON NULL,
    `contentGapsJson` JSON NULL,
    `runDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_competitor_reports_pipelineRunId_idx`(`pipelineRunId`),
    INDEX `smm_competitor_reports_competitorHandle_platform_idx`(`competitorHandle`, `platform`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_scripts` (
    `id` VARCHAR(191) NOT NULL,
    `researchBriefId` VARCHAR(191) NULL,
    `competitorReportId` VARCHAR(191) NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `scriptBody` TEXT NOT NULL,
    `hookVariantsJson` JSON NULL,
    `approvedHook` TEXT NULL,
    `caption` TEXT NULL,
    `hashtagsJson` JSON NULL,
    `seoTagsJson` JSON NULL,
    `altText` VARCHAR(191) NULL,
    `platformVariantsJson` JSON NULL,
    `status` ENUM('DRAFT', 'HOOK_PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `smm_scripts_status_idx`(`status`),
    INDEX `smm_scripts_pipelineRunId_idx`(`pipelineRunId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_videos` (
    `id` VARCHAR(191) NOT NULL,
    `scriptId` VARCHAR(191) NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `videoUrl` VARCHAR(191) NULL,
    `thumbnailUrl` VARCHAR(191) NULL,
    `platformVariantsJson` JSON NULL,
    `renderStatus` ENUM('PENDING', 'RENDERING', 'READY', 'ERROR') NOT NULL DEFAULT 'PENDING',
    `heygenJobId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_videos_renderStatus_idx`(`renderStatus`),
    INDEX `smm_videos_pipelineRunId_idx`(`pipelineRunId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_posts` (
    `id` VARCHAR(191) NOT NULL,
    `videoId` VARCHAR(191) NULL,
    `pipelineRunId` VARCHAR(191) NULL,
    `platform` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NULL,
    `postUrl` VARCHAR(191) NULL,
    `caption` TEXT NULL,
    `hashtags` TEXT NULL,
    `postedAt` DATETIME(3) NULL,
    `status` ENUM('QUEUED', 'POSTED', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_posts_status_idx`(`status`),
    INDEX `smm_posts_pipelineRunId_idx`(`pipelineRunId`),
    INDEX `smm_posts_platform_postedAt_idx`(`platform`, `postedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smm_performance` (
    `id` VARCHAR(191) NOT NULL,
    `postId` VARCHAR(191) NOT NULL,
    `views` INTEGER NOT NULL DEFAULT 0,
    `likes` INTEGER NOT NULL DEFAULT 0,
    `comments` INTEGER NOT NULL DEFAULT 0,
    `shares` INTEGER NOT NULL DEFAULT 0,
    `saves` INTEGER NOT NULL DEFAULT 0,
    `followersGained` INTEGER NOT NULL DEFAULT 0,
    `engagementRate` DOUBLE NULL,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `topPerformer` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `smm_performance_postId_recordedAt_idx`(`postId`, `recordedAt` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_content_runners` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `intervalHours` INTEGER NOT NULL DEFAULT 24,
    `nextRunAt` DATETIME(3) NULL,
    `categoryIds` JSON NOT NULL,
    `generateFeaturedImage` BOOLEAN NOT NULL DEFAULT true,
    `minScoreSeoAeoGeo` INTEGER NOT NULL DEFAULT 80,
    `fallbackOgImageUrl` VARCHAR(191) NULL,
    `voiceNotes` TEXT NULL,
    `brandImageNotes` TEXT NULL,
    `recycleTopicsAfterDays` INTEGER NULL,
    `llmProvider` ENUM('openai', 'anthropic', 'openrouter', 'moonshot', 'zhipu', 'xai', 'gemini', 'custom_openai_compatible') NULL,
    `llmModel` VARCHAR(191) NULL,
    `llmBaseUrlOverride` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `blog_content_runners_enabled_nextRunAt_idx`(`enabled`, `nextRunAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_runner_topics` (
    `id` VARCHAR(191) NOT NULL,
    `runnerId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `keywords` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `consumedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `blog_runner_topics_runnerId_consumedAt_sortOrder_idx`(`runnerId`, `consumedAt`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_runner_sources` (
    `id` VARCHAR(191) NOT NULL,
    `runnerId` VARCHAR(191) NOT NULL,
    `kind` ENUM('COMPETITOR_URL', 'OUR_PAGE_URL', 'UPLOAD') NOT NULL,
    `url` VARCHAR(191) NULL,
    `fileUrl` VARCHAR(191) NULL,
    `originalName` VARCHAR(191) NULL,
    `extractedText` TEXT NULL,
    `contentSha256` VARCHAR(191) NULL,
    `fetchedAt` DATETIME(3) NULL,
    `lastError` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `blog_runner_sources_runnerId_kind_idx`(`runnerId`, `kind`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_runner_reference_images` (
    `id` VARCHAR(191) NOT NULL,
    `runnerId` VARCHAR(191) NOT NULL,
    `imageUrl` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `blog_runner_reference_images_runnerId_sortOrder_idx`(`runnerId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_generation_jobs` (
    `id` VARCHAR(191) NOT NULL,
    `runnerId` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'RUNNING', 'DONE', 'ERROR') NOT NULL DEFAULT 'PENDING',
    `scheduledFor` DATETIME(3) NOT NULL,
    `startedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,
    `errorLog` TEXT NULL,
    `resultPostId` VARCHAR(191) NULL,
    `inputSnapshot` JSON NULL,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `failureNotifiedAt` DATETIME(3) NULL,
    `enqueueSource` ENUM('UNKNOWN', 'CRON', 'MANUAL') NOT NULL DEFAULT 'UNKNOWN',
    `executionLogs` TEXT NULL,

    INDEX `blog_generation_jobs_status_scheduledFor_idx`(`status`, `scheduledFor`),
    UNIQUE INDEX `blog_generation_jobs_runnerId_scheduledFor_key`(`runnerId`, `scheduledFor`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `zernio_tenant_profiles` (
    `id` VARCHAR(191) NOT NULL,
    `zernioProfileId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL DEFAULT 'CMS default',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `zernio_tenant_profiles_zernioProfileId_key`(`zernioProfileId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `zernio_social_accounts` (
    `id` VARCHAR(191) NOT NULL,
    `tenantProfileId` VARCHAR(191) NOT NULL,
    `zernioAccountId` VARCHAR(191) NOT NULL,
    `platform` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NULL,
    `displayName` VARCHAR(191) NULL,
    `avatarUrl` VARCHAR(191) NULL,
    `profileJson` JSON NULL,
    `connectedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `disconnectedAt` DATETIME(3) NULL,

    UNIQUE INDEX `zernio_social_accounts_zernioAccountId_key`(`zernioAccountId`),
    INDEX `zernio_social_accounts_tenantProfileId_idx`(`tenantProfileId`),
    INDEX `zernio_social_accounts_platform_idx`(`platform`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `smtp_settings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'default',
    `host` VARCHAR(191) NOT NULL,
    `port` INTEGER NOT NULL,
    `username` VARCHAR(191) NOT NULL,
    `passwordEncrypted` TEXT NOT NULL,
    `encryption` ENUM('TLS', 'SSL', 'NONE') NOT NULL DEFAULT 'TLS',
    `fromEmail` VARCHAR(191) NOT NULL,
    `fromName` VARCHAR(191) NOT NULL,
    `notificationEmail` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `form_confirmation_email_templates` (
    `id` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL DEFAULT 'Thank you, {{name}}!',
    `htmlBody` TEXT NOT NULL,
    `textBody` TEXT NOT NULL,
    `headerImageUrl` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `form_submissions` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `subject` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `companyName` VARCHAR(191) NULL,
    `firstName` VARCHAR(191) NULL,
    `lastName` VARCHAR(191) NULL,
    `consentAccepted` BOOLEAN NULL,
    `metadata` JSON NULL,
    `status` ENUM('UNREAD', 'READ') NOT NULL DEFAULT 'UNREAD',
    `source` VARCHAR(191) NOT NULL DEFAULT 'hero-consultation',
    `ipAddress` VARCHAR(191) NULL,
    `ipCity` VARCHAR(191) NULL,
    `ipCountry` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `form_submissions_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `form_submissions_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `home_popup_form_settings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'default',
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `delaySeconds` INTEGER NOT NULL DEFAULT 10,
    `showOncePerSession` BOOLEAN NOT NULL DEFAULT true,
    `successTitle` VARCHAR(191) NOT NULL,
    `successMessage` TEXT NOT NULL,
    `consentLabel` VARCHAR(191) NOT NULL,
    `submitLabel` VARCHAR(191) NOT NULL DEFAULT 'Submit',
    `steps` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recaptcha_settings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'default',
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `version` ENUM('V2', 'V3') NOT NULL DEFAULT 'V3',
    `siteKey` VARCHAR(191) NULL,
    `secretKeyEncrypted` TEXT NULL,
    `v3MinScore` DOUBLE NOT NULL DEFAULT 0.5,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_keys` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `keyPrefix` VARCHAR(191) NOT NULL,
    `keyHash` VARCHAR(191) NOT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `lastUsedAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `api_keys_keyHash_key`(`keyHash`),
    INDEX `api_keys_keyPrefix_idx`(`keyPrefix`),
    INDEX `api_keys_createdById_idx`(`createdById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_request_logs` (
    `id` VARCHAR(191) NOT NULL,
    `apiKeyId` VARCHAR(191) NOT NULL,
    `method` VARCHAR(191) NOT NULL,
    `path` VARCHAR(191) NOT NULL,
    `statusCode` INTEGER NOT NULL,
    `ip` VARCHAR(191) NOT NULL,
    `userAgent` VARCHAR(191) NULL,
    `durationMs` INTEGER NULL,
    `errorMessage` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `api_request_logs_apiKeyId_createdAt_idx`(`apiKeyId`, `createdAt`),
    INDEX `api_request_logs_createdAt_idx`(`createdAt`),
    INDEX `api_request_logs_ip_idx`(`ip`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Account` ADD CONSTRAINT `Account_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Session` ADD CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Category` ADD CONSTRAINT `Category_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Category`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostCategory` ADD CONSTRAINT `PostCategory_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `Post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostCategory` ADD CONSTRAINT `PostCategory_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostTag` ADD CONSTRAINT `PostTag_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `Post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostTag` ADD CONSTRAINT `PostTag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Post` ADD CONSTRAINT `Post_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostTranslation` ADD CONSTRAINT `PostTranslation_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `Post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostRevision` ADD CONSTRAINT `PostRevision_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `Post`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PostRevision` ADD CONSTRAINT `PostRevision_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeApp` ADD CONSTRAINT `KnowledgeApp_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `KnowledgeApp`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeSection` ADD CONSTRAINT `KnowledgeSection_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `KnowledgeSection`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticle` ADD CONSTRAINT `KnowledgeArticle_primaryAppId_fkey` FOREIGN KEY (`primaryAppId`) REFERENCES `KnowledgeApp`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticle` ADD CONSTRAINT `KnowledgeArticle_primarySectionId_fkey` FOREIGN KEY (`primarySectionId`) REFERENCES `KnowledgeSection`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticle` ADD CONSTRAINT `KnowledgeArticle_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticleApp` ADD CONSTRAINT `KnowledgeArticleApp_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `KnowledgeArticle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticleApp` ADD CONSTRAINT `KnowledgeArticleApp_appId_fkey` FOREIGN KEY (`appId`) REFERENCES `KnowledgeApp`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticleSection` ADD CONSTRAINT `KnowledgeArticleSection_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `KnowledgeArticle`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeArticleSection` ADD CONSTRAINT `KnowledgeArticleSection_sectionId_fkey` FOREIGN KEY (`sectionId`) REFERENCES `KnowledgeSection`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MediaAsset` ADD CONSTRAINT `MediaAsset_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_agent_runs` ADD CONSTRAINT `smm_agent_runs_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_agent_runs` ADD CONSTRAINT `smm_agent_runs_triggeredById_fkey` FOREIGN KEY (`triggeredById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_agent_events` ADD CONSTRAINT `smm_agent_events_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_research_briefs` ADD CONSTRAINT `smm_research_briefs_agentRunId_fkey` FOREIGN KEY (`agentRunId`) REFERENCES `smm_agent_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_research_briefs` ADD CONSTRAINT `smm_research_briefs_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_competitor_reports` ADD CONSTRAINT `smm_competitor_reports_agentRunId_fkey` FOREIGN KEY (`agentRunId`) REFERENCES `smm_agent_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_competitor_reports` ADD CONSTRAINT `smm_competitor_reports_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_scripts` ADD CONSTRAINT `smm_scripts_researchBriefId_fkey` FOREIGN KEY (`researchBriefId`) REFERENCES `smm_research_briefs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_scripts` ADD CONSTRAINT `smm_scripts_competitorReportId_fkey` FOREIGN KEY (`competitorReportId`) REFERENCES `smm_competitor_reports`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_scripts` ADD CONSTRAINT `smm_scripts_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_videos` ADD CONSTRAINT `smm_videos_scriptId_fkey` FOREIGN KEY (`scriptId`) REFERENCES `smm_scripts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_videos` ADD CONSTRAINT `smm_videos_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_posts` ADD CONSTRAINT `smm_posts_videoId_fkey` FOREIGN KEY (`videoId`) REFERENCES `smm_videos`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_posts` ADD CONSTRAINT `smm_posts_pipelineRunId_fkey` FOREIGN KEY (`pipelineRunId`) REFERENCES `smm_pipeline_runs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `smm_performance` ADD CONSTRAINT `smm_performance_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `smm_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_runner_topics` ADD CONSTRAINT `blog_runner_topics_runnerId_fkey` FOREIGN KEY (`runnerId`) REFERENCES `blog_content_runners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_runner_sources` ADD CONSTRAINT `blog_runner_sources_runnerId_fkey` FOREIGN KEY (`runnerId`) REFERENCES `blog_content_runners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_runner_reference_images` ADD CONSTRAINT `blog_runner_reference_images_runnerId_fkey` FOREIGN KEY (`runnerId`) REFERENCES `blog_content_runners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_generation_jobs` ADD CONSTRAINT `blog_generation_jobs_runnerId_fkey` FOREIGN KEY (`runnerId`) REFERENCES `blog_content_runners`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_generation_jobs` ADD CONSTRAINT `blog_generation_jobs_resultPostId_fkey` FOREIGN KEY (`resultPostId`) REFERENCES `Post`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `zernio_social_accounts` ADD CONSTRAINT `zernio_social_accounts_tenantProfileId_fkey` FOREIGN KEY (`tenantProfileId`) REFERENCES `zernio_tenant_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `api_keys` ADD CONSTRAINT `api_keys_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `api_request_logs` ADD CONSTRAINT `api_request_logs_apiKeyId_fkey` FOREIGN KEY (`apiKeyId`) REFERENCES `api_keys`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
