CREATE INDEX "lead_created_idx" ON "lead" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "lead_open_idx" ON "lead" USING btree ("owner_id","status","next_contact_at","offer_value") WHERE status not in ('won', 'lost');--> statement-breakpoint
CREATE INDEX "lead_activity_status_idx" ON "lead_activity" USING btree ("created_at") WHERE type = 'status_changed';