DROP INDEX "lead_owner_id_idx";--> statement-breakpoint
DROP INDEX "lead_next_contact_at_idx";--> statement-breakpoint
DROP INDEX "lead_phone_idx";--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "phone_digits" text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9]', '', 'g')) STORED NOT NULL;--> statement-breakpoint
CREATE INDEX "lead_queue_idx" ON "lead" USING btree ("next_contact_at","created_at" DESC NULLS LAST,"id");--> statement-breakpoint
CREATE INDEX "lead_owner_queue_idx" ON "lead" USING btree ("owner_id","next_contact_at","created_at" DESC NULLS LAST,"id");--> statement-breakpoint
CREATE INDEX "lead_name_search_idx" ON "lead" USING gin (f_unaccent("name") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "lead_city_search_idx" ON "lead" USING gin (f_unaccent("city") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "lead_phone_digits_search_idx" ON "lead" USING gin ("phone_digits" gin_trgm_ops);