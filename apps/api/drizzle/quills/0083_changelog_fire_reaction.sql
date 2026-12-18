ALTER TABLE "quills"."changelog_reactions" DROP CONSTRAINT "changelog_reactions_emoji_check";--> statement-breakpoint
ALTER TABLE "quills"."changelog_reactions" ADD CONSTRAINT "changelog_reactions_emoji_check" CHECK ("quills"."changelog_reactions"."emoji" IN ('👍','❤️','🎉','🔥','😄','😕','👀','🚀')) NOT VALID;--> statement-breakpoint
ALTER TABLE "quills"."changelog_reactions" VALIDATE CONSTRAINT "changelog_reactions_emoji_check";
--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
