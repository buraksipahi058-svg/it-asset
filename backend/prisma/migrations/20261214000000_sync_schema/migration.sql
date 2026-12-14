-- Faz 0.4: İlk migration (20260416215141_init_full_schema) ile schema.prisma arasındaki farkı kapatır.
-- 1) Fotoğraf kolonları TEXT -> TEXT[] (mevcut tek değer dizinin ilk elemanı olarak korunur)
-- 2) Kullanıcı bazlı zimmet tabloları (UserAssignmentDocument, UserAssignmentItem)
--
-- NOT: Veritabanınız daha önce `prisma db push` ile güncellendiyse bu tablolar zaten vardır.
-- O durumda bu migration'ı çalıştırmak yerine uygulanmış olarak işaretleyin:
--   npx prisma migrate resolve --applied 20261214000000_sync_schema

-- AlterTable: Asset.mainPhoto
ALTER TABLE "Asset" ALTER COLUMN "mainPhoto" DROP NOT NULL;
ALTER TABLE "Asset" ALTER COLUMN "mainPhoto" SET DATA TYPE TEXT[]
  USING CASE WHEN "mainPhoto" IS NULL OR "mainPhoto" = '' THEN ARRAY[]::TEXT[] ELSE ARRAY["mainPhoto"] END;

-- AlterTable: Asset.conditionVerificationPhoto
ALTER TABLE "Asset" ALTER COLUMN "conditionVerificationPhoto" SET DATA TYPE TEXT[]
  USING CASE WHEN "conditionVerificationPhoto" IS NULL OR "conditionVerificationPhoto" = '' THEN ARRAY[]::TEXT[] ELSE ARRAY["conditionVerificationPhoto"] END;

-- AlterTable: AssetAssignment.conditionPhoto
ALTER TABLE "AssetAssignment" ALTER COLUMN "conditionPhoto" DROP NOT NULL;
ALTER TABLE "AssetAssignment" ALTER COLUMN "conditionPhoto" SET DATA TYPE TEXT[]
  USING CASE WHEN "conditionPhoto" IS NULL OR "conditionPhoto" = '' THEN ARRAY[]::TEXT[] ELSE ARRAY["conditionPhoto"] END;

-- CreateTable
CREATE TABLE "UserAssignmentDocument" (
    "id" SERIAL NOT NULL,
    "documentNo" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "department" TEXT,
    "deliveryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "returnDate" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserAssignmentDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserAssignmentItem" (
    "id" SERIAL NOT NULL,
    "assignmentDocumentId" INTEGER NOT NULL,
    "itemType" TEXT NOT NULL,
    "brandModel" TEXT,
    "serialNumber" TEXT,
    "imei" TEXT,
    "phoneNumber" TEXT,
    "description" TEXT,
    "purchaseDate" TIMESTAMP(3),
    "warrantyStatus" TEXT,
    "returnedAt" TIMESTAMP(3),

    CONSTRAINT "UserAssignmentItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserAssignmentDocument_documentNo_key" ON "UserAssignmentDocument"("documentNo");

-- AddForeignKey
ALTER TABLE "UserAssignmentDocument" ADD CONSTRAINT "UserAssignmentDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserAssignmentItem" ADD CONSTRAINT "UserAssignmentItem_assignmentDocumentId_fkey" FOREIGN KEY ("assignmentDocumentId") REFERENCES "UserAssignmentDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
