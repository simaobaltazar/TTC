/*
  Warnings:

  - You are about to drop the column `ends_at` on the `reservations` table. All the data in the column will be lost.
  - You are about to drop the column `starts_at` on the `reservations` table. All the data in the column will be lost.
  - Added the required column `reserved_on` to the `reservations` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "reservations" DROP COLUMN "ends_at",
DROP COLUMN "starts_at",
ADD COLUMN     "reserved_on" DATE NOT NULL;

-- A mesma caixa não pode ter duas reservas em curso no mesmo dia
CREATE UNIQUE INDEX "reservations_box_day_active_key"
ON "reservations" ("box_id", "reserved_on")
WHERE "status" IN ('agendada', 'ativa', 'entregue');
