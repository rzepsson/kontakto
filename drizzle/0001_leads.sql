CREATE TYPE "public"."lead_source" AS ENUM('form', 'phone', 'import', 'referral');--> statement-breakpoint
CREATE TYPE "public"."lead_status" AS ENUM('new', 'contact', 'offer', 'won', 'lost');--> statement-breakpoint
CREATE TABLE "lead" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"city" text,
	"interest" text,
	"status" "lead_status" DEFAULT 'new' NOT NULL,
	"source" "lead_source" NOT NULL,
	"owner_id" text,
	"next_contact_at" timestamp with time zone,
	"next_contact_note" text,
	"offer_value" integer,
	"consent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lead_owner_id_idx" ON "lead" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "lead_next_contact_at_idx" ON "lead" USING btree ("next_contact_at");--> statement-breakpoint
CREATE INDEX "lead_phone_idx" ON "lead" USING btree ("phone");