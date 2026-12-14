-- Faz 2: Alan modeli
-- - Serbest metin rol/durum/tip alanları enum'a çevrilir (mevcut veri eşlenerek korunur)
-- - AssetLog -> AuditLog (eski kayıtlar taşınır), kim yaptı (actorId) bilgisi
-- - Soft delete (deletedAt), updatedAt kolonları
-- - Otomatik numaralandırma (assetTag, belge no) için Sequence tablosu
-- - UserAssignmentItem envanterdeki Asset'e bağlanabilir (iki zimmet modelinin birleşmesi)
-- - Fotoğraf alanlarında "/uploads/" öneki kaldırılır; yalnızca dosya adı tutulur

-- ---------- Enum'lar ----------
CREATE TYPE "Role" AS ENUM ('ADMIN', 'IT_STAFF', 'AUDITOR', 'EMPLOYEE');
CREATE TYPE "AssetStatus" AS ENUM ('IN_STORAGE', 'IN_USE', 'UNDER_MAINTENANCE', 'FAULTY', 'LOST', 'RETIRED');
CREATE TYPE "ItemType" AS ENUM ('NOTEBOOK', 'PHONE', 'SIM_CARD', 'MONITOR', 'ACCESSORY', 'BAG', 'KEYBOARD_MOUSE', 'OTHER');
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'RESTORE', 'ASSIGN', 'RETURN', 'LOGIN');

-- ---------- User ----------
ALTER TABLE "User"
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "department" TEXT,
  ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "User" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "User" ALTER COLUMN "role" SET DATA TYPE "Role" USING (
  CASE lower(trim("role"))
    WHEN 'admin' THEN 'ADMIN'
    WHEN 'it_staff' THEN 'IT_STAFF'
    WHEN 'auditor' THEN 'AUDITOR'
    ELSE 'EMPLOYEE'
  END
)::"Role";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'EMPLOYEE';

-- ---------- Category / Location ----------
ALTER TABLE "Category"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Category" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "Location"
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Location" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- ---------- Asset ----------
ALTER TABLE "Asset"
  ADD COLUMN "assetTag" TEXT,
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN "purchaseDate" DROP NOT NULL;
ALTER TABLE "Asset" ALTER COLUMN "updatedAt" DROP DEFAULT;

UPDATE "Asset" SET "assetTag" = 'IT-' || lpad("id"::text, 6, '0');
ALTER TABLE "Asset" ALTER COLUMN "assetTag" SET NOT NULL;

ALTER TABLE "Asset" ALTER COLUMN "status" SET DATA TYPE "AssetStatus" USING (
  CASE lower(trim("status"))
    WHEN 'in use' THEN 'IN_USE'
    WHEN 'in storage' THEN 'IN_STORAGE'
    WHEN 'under maintenance' THEN 'UNDER_MAINTENANCE'
    WHEN 'faulty' THEN 'FAULTY'
    WHEN 'lost' THEN 'LOST'
    WHEN 'retired' THEN 'RETIRED'
    ELSE 'IN_STORAGE'
  END
)::"AssetStatus";
ALTER TABLE "Asset" ALTER COLUMN "status" SET DEFAULT 'IN_STORAGE';

UPDATE "Asset" SET
  "mainPhoto" = ARRAY(SELECT regexp_replace(p, '^/?uploads/', '') FROM unnest("mainPhoto") AS p),
  "conditionVerificationPhoto" = ARRAY(SELECT regexp_replace(p, '^/?uploads/', '') FROM unnest("conditionVerificationPhoto") AS p);

-- ---------- AssetAssignment ----------
ALTER TABLE "AssetAssignment"
  ADD COLUMN "assignedById" INTEGER,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "returnNotes" TEXT,
  ADD COLUMN "returnedById" INTEGER;

UPDATE "AssetAssignment" SET
  "conditionPhoto" = ARRAY(SELECT regexp_replace(p, '^/?uploads/', '') FROM unnest("conditionPhoto") AS p)
WHERE "conditionPhoto" IS NOT NULL;

-- ---------- UserAssignmentDocument / Item ----------
ALTER TABLE "UserAssignmentDocument"
  ADD COLUMN "createdById" INTEGER,
  ADD COLUMN "deletedAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "UserAssignmentDocument" ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "UserAssignmentItem"
  ADD COLUMN "assetAssignmentId" INTEGER,
  ADD COLUMN "assetId" INTEGER,
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "UserAssignmentItem" ALTER COLUMN "itemType" SET DATA TYPE "ItemType" USING (
  CASE WHEN upper(trim("itemType")) IN ('NOTEBOOK','PHONE','SIM_CARD','MONITOR','ACCESSORY','BAG','KEYBOARD_MOUSE','OTHER')
       THEN upper(trim("itemType")) ELSE 'OTHER' END
)::"ItemType";

-- ---------- AuditLog (AssetLog'un yerine) ----------
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "action" "AuditAction" NOT NULL,
    "actorId" INTEGER,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

INSERT INTO "AuditLog" ("entityType", "entityId", "action", "before", "after", "createdAt")
SELECT 'Asset', "assetId",
  (CASE
     WHEN upper("actionType") LIKE 'ASSIGN%' THEN 'ASSIGN'
     WHEN upper("actionType") LIKE 'RETURN%' THEN 'RETURN'
     ELSE 'UPDATE'
   END)::"AuditAction",
  "oldValue", "newValue", "createdAt"
FROM "AssetLog"
ORDER BY "id";

ALTER TABLE "AssetLog" DROP CONSTRAINT "AssetLog_assetId_fkey";
DROP TABLE "AssetLog";

-- ---------- Sequence ----------
CREATE TABLE "Sequence" (
    "name" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Sequence_pkey" PRIMARY KEY ("name")
);
INSERT INTO "Sequence" ("name", "value") SELECT 'asset', COALESCE(MAX("id"), 0) FROM "Asset";

-- ---------- İndeksler ----------
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE UNIQUE INDEX "Asset_assetTag_key" ON "Asset"("assetTag");
CREATE INDEX "Asset_status_idx" ON "Asset"("status");
CREATE INDEX "Asset_assignedUserId_idx" ON "Asset"("assignedUserId");
CREATE INDEX "Asset_deletedAt_idx" ON "Asset"("deletedAt");
CREATE INDEX "AssetAssignment_assetId_returnedAt_idx" ON "AssetAssignment"("assetId", "returnedAt");
CREATE INDEX "AssetAssignment_userId_idx" ON "AssetAssignment"("userId");
CREATE UNIQUE INDEX "UserAssignmentItem_assetAssignmentId_key" ON "UserAssignmentItem"("assetAssignmentId");

-- ---------- Yabancı anahtarlar ----------
ALTER TABLE "AssetAssignment" ADD CONSTRAINT "AssetAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AssetAssignment" ADD CONSTRAINT "AssetAssignment_returnedById_fkey" FOREIGN KEY ("returnedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UserAssignmentDocument" ADD CONSTRAINT "UserAssignmentDocument_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UserAssignmentItem" ADD CONSTRAINT "UserAssignmentItem_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UserAssignmentItem" ADD CONSTRAINT "UserAssignmentItem_assetAssignmentId_fkey" FOREIGN KEY ("assetAssignmentId") REFERENCES "AssetAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
