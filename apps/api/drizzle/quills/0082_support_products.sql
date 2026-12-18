CREATE TABLE "quills"."support_product_boards" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"product_id" uuid NOT NULL,
	"board_id" uuid NOT NULL,
	"members_only" boolean NOT NULL,
	CONSTRAINT "support_product_boards_workspace_id_board_id_pk" PRIMARY KEY("workspace_id","board_id")
);
--> statement-breakpoint
ALTER TABLE "quills"."support_product_boards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "quills"."support_products" (
	"workspace_id" text DEFAULT nullif(current_setting('quills.workspace_id', true), '') NOT NULL,
	"id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"team_id" uuid,
	"brand_id" uuid,
	"help_category_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "support_products_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "quills"."support_products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD COLUMN "product_id" uuid;--> statement-breakpoint
ALTER TABLE "quills"."support_product_boards" ADD CONSTRAINT "support_product_boards_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_product_boards" ADD CONSTRAINT "support_product_boards_product_fk" FOREIGN KEY ("workspace_id","product_id") REFERENCES "quills"."support_products"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_product_boards" ADD CONSTRAINT "support_product_boards_board_fk" FOREIGN KEY ("workspace_id","board_id") REFERENCES "quills"."boards"("workspace_id","id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_products" ADD CONSTRAINT "support_products_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_products" ADD CONSTRAINT "support_products_team_fk" FOREIGN KEY ("workspace_id","team_id") REFERENCES "quills"."teams"("workspace_id","id") ON DELETE SET NULL ("team_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_products" ADD CONSTRAINT "support_products_brand_fk" FOREIGN KEY ("workspace_id","brand_id") REFERENCES "quills"."brands"("workspace_id","id") ON DELETE SET NULL ("brand_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
ALTER TABLE "quills"."support_products" ADD CONSTRAINT "support_products_help_fk" FOREIGN KEY ("workspace_id","help_category_id") REFERENCES "quills"."kb_categories"("workspace_id","id") ON DELETE SET NULL ("help_category_id") ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE;--> statement-breakpoint
CREATE UNIQUE INDEX "support_product_boards_slot_idx" ON "quills"."support_product_boards" USING btree ("workspace_id","product_id","members_only");--> statement-breakpoint
CREATE UNIQUE INDEX "support_products_slug_idx" ON "quills"."support_products" USING btree ("workspace_id","slug");--> statement-breakpoint
ALTER TABLE "quills"."conversations" ADD CONSTRAINT "conversations_product_fk" FOREIGN KEY ("workspace_id","product_id") REFERENCES "quills"."support_products"("workspace_id","id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY IMMEDIATE NOT VALID;
--> statement-breakpoint
ALTER TABLE "quills"."conversations" VALIDATE CONSTRAINT "conversations_product_fk";--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."support_product_boards" AS PERMISSIVE FOR ALL TO public USING ("quills"."support_product_boards"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."support_product_boards"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));--> statement-breakpoint
CREATE POLICY "workspace_isolation" ON "quills"."support_products" AS PERMISSIVE FOR ALL TO public USING ("quills"."support_products"."workspace_id" = nullif(current_setting('quills.workspace_id', true), '')) WITH CHECK ("quills"."support_products"."workspace_id" = nullif(current_setting('quills.workspace_id', true), ''));
--> statement-breakpoint
ALTER TABLE "quills"."support_product_boards" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "quills"."support_products" FORCE ROW LEVEL SECURITY;

--> statement-breakpoint
SELECT quills_migrations.capture_schema_manifest();
