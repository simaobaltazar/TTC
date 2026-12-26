-- This is an empty migration.
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_ends_after_starts" CHECK ("ends_at" > "starts_at");