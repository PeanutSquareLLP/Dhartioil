SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS `blog_generation_jobs`;
DROP TABLE IF EXISTS `blog_runner_reference_images`;
DROP TABLE IF EXISTS `blog_runner_sources`;
DROP TABLE IF EXISTS `blog_runner_topics`;
DROP TABLE IF EXISTS `blog_content_runners`;
SET FOREIGN_KEY_CHECKS=1;

DELETE FROM `Permission` WHERE `module` = 'blog_runners';
