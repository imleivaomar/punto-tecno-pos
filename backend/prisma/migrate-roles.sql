-- Migración única: convierte la columna "role" (enum) en "roles" (array),
-- preservando el rol asignado a cada usuario existente.
-- Es idempotente: si "role" ya no existe (ya migrado), no hace nada.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'role')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'roles') THEN
    ALTER TABLE "users" ADD COLUMN "roles" "Role"[] NOT NULL DEFAULT '{CASHIER}';
    UPDATE "users" SET "roles" = ARRAY["role"]::"Role"[];
    ALTER TABLE "users" DROP COLUMN "role";
  END IF;
END $$;
