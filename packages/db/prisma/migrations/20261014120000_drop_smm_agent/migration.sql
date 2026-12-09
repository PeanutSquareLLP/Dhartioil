-- Drop SMM agent pipeline tables. smm_settings stays for plugin and blog-runner config.
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS `smm_performance`;
DROP TABLE IF EXISTS `smm_posts`;
DROP TABLE IF EXISTS `smm_videos`;
DROP TABLE IF EXISTS `smm_scripts`;
DROP TABLE IF EXISTS `smm_research_briefs`;
DROP TABLE IF EXISTS `smm_competitor_reports`;
DROP TABLE IF EXISTS `smm_agent_events`;
DROP TABLE IF EXISTS `smm_agent_runs`;
DROP TABLE IF EXISTS `smm_pipeline_runs`;
SET FOREIGN_KEY_CHECKS=1;

DELETE FROM `Permission` WHERE `module` = 'smm';
