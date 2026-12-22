-- CreateIndex
CREATE UNIQUE INDEX "reservations_table_id_reservation_time_key" ON "reservations"("table_id", "reservation_time");
