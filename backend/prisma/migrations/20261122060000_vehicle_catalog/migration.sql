-- CreateEnum
CREATE TYPE "CatalogRecordStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "CatalogMarketStatus" AS ENUM ('CURRENT', 'DISCONTINUED', 'UNKNOWN');

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'CATALOG_IMPORTED';
ALTER TYPE "AuditAction" ADD VALUE 'CATALOG_REVIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'CATALOG_VEHICLE_LINKED';

-- CreateEnum
CREATE TYPE "CatalogYearKind" AS ENUM ('MODEL_YEAR', 'REGISTRAL_YEAR', 'SOURCE_REPORTED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "CatalogSourceType" AS ENUM ('OFFICIAL_REGISTRY', 'MANUFACTURER', 'OFFICIAL_IMPORTER', 'COMMERCIAL_REFERENCE', 'MANUAL_SUBMISSION');

-- CreateEnum
CREATE TYPE "CatalogReusePermission" AS ENUM ('AUTHORIZED', 'REFERENCE_ONLY', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "CatalogFuelCode" AS ENUM ('GASOLINE', 'DIESEL', 'HYBRID', 'PLUGIN_HYBRID', 'ELECTRIC', 'LPG', 'CNG', 'HYDROGEN', 'OTHER');

-- CreateEnum
CREATE TYPE "CatalogTransmission" AS ENUM ('MANUAL', 'AUTOMATIC', 'CVT', 'DCT', 'SINGLE_SPEED', 'OTHER');

-- CreateEnum
CREATE TYPE "CatalogDrivetrain" AS ENUM ('FWD', 'RWD', 'AWD', 'FOUR_WD', 'OTHER');

-- CreateEnum
CREATE TYPE "CatalogImageLicense" AS ENUM ('CC0', 'CC_BY', 'CC_BY_SA', 'PUBLIC_DOMAIN', 'AUTHORIZED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "CatalogImportFormat" AS ENUM ('CSV', 'JSON');

-- CreateEnum
CREATE TYPE "CatalogImportStatus" AS ENUM ('PREVIEWED', 'COMMITTED', 'FAILED');

-- CreateEnum
CREATE TYPE "CatalogReviewDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CatalogMatchStatus" AS ENUM ('UNLINKED', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "CatalogBodyCategory" AS ENUM ('AUTOMOBILE', 'COMMERCIAL', 'MOTORCYCLE', 'OTHER');

-- AlterTable
ALTER TABLE "vehicles" ADD COLUMN     "catalogLinkedAt" TIMESTAMP(3),
ADD COLUMN     "catalogLinkedById" TEXT,
ADD COLUMN     "catalogMatchStatus" "CatalogMatchStatus" NOT NULL DEFAULT 'UNLINKED',
ADD COLUMN     "catalogModelYearId" TEXT,
ADD COLUMN     "catalogTrimId" TEXT;

-- CreateTable
CREATE TABLE "vehicle_catalog_sources" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "type" "CatalogSourceType" NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "publisher" VARCHAR(160) NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "url" TEXT NOT NULL,
    "version" VARCHAR(80) NOT NULL,
    "accessedAt" TIMESTAMP(3) NOT NULL,
    "reusePermission" "CatalogReusePermission" NOT NULL DEFAULT 'UNKNOWN',
    "licenseName" VARCHAR(160),
    "licenseUrl" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_catalog_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_catalog_brands" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "normalizedName" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "originCountryCode" CHAR(2),
    "logoUrl" TEXT,
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_catalog_brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_catalog_models" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "normalizedName" VARCHAR(140) NOT NULL,
    "registralStyle" VARCHAR(160),
    "normalizedStyle" VARCHAR(180),
    "segment" VARCHAR(80),
    "bodyTypeId" TEXT,
    "marketStatus" "CatalogMarketStatus" NOT NULL DEFAULT 'UNKNOWN',
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_catalog_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_generations" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "normalizedName" VARCHAR(140) NOT NULL,
    "startYear" INTEGER,
    "endYear" INTEGER,
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_generations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_model_years" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "generationId" TEXT,
    "year" INTEGER NOT NULL,
    "yearKind" "CatalogYearKind" NOT NULL DEFAULT 'MODEL_YEAR',
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_model_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_trims" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "generationId" TEXT,
    "modelYearId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "normalizedName" VARCHAR(140) NOT NULL,
    "engineName" VARCHAR(120),
    "displacementCc" INTEGER,
    "displacementCcRaw" VARCHAR(40),
    "fuelTypeRaw" VARCHAR(40),
    "fuelTypeId" TEXT,
    "transmission" "CatalogTransmission",
    "transmissionRaw" VARCHAR(80),
    "drivetrain" "CatalogDrivetrain",
    "drivetrainRaw" VARCHAR(40),
    "bodyTypeId" TEXT,
    "powerHp" DECIMAL(8,2),
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_trims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_body_types" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" "CatalogBodyCategory" NOT NULL DEFAULT 'AUTOMOBILE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_body_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_fuel_types" (
    "id" TEXT NOT NULL,
    "code" "CatalogFuelCode" NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "isElectrified" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_fuel_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_specifications" (
    "id" TEXT NOT NULL,
    "trimId" TEXT,
    "modelYearId" TEXT,
    "key" VARCHAR(100) NOT NULL,
    "valueText" TEXT,
    "valueNumber" DECIMAL(14,3),
    "unit" VARCHAR(32),
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_specifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_images" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "generationId" TEXT,
    "modelYearId" TEXT,
    "trimId" TEXT,
    "url" TEXT NOT NULL,
    "license" "CatalogImageLicense" NOT NULL,
    "author" VARCHAR(160) NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "licenseUrl" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "status" "CatalogRecordStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_brand_aliases" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "normalizedName" VARCHAR(140) NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_brand_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_model_aliases" (
    "id" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "normalizedName" VARCHAR(160) NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_model_aliases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_catalog_imports" (
    "id" TEXT NOT NULL,
    "format" "CatalogImportFormat" NOT NULL,
    "status" "CatalogImportStatus" NOT NULL DEFAULT 'PREVIEWED',
    "importVersion" VARCHAR(80) NOT NULL,
    "sourceIds" TEXT[],
    "contentHash" VARCHAR(64) NOT NULL,
    "inputRowCount" INTEGER NOT NULL,
    "createdCount" INTEGER NOT NULL DEFAULT 0,
    "updatedCount" INTEGER NOT NULL DEFAULT 0,
    "rejectedCount" INTEGER NOT NULL DEFAULT 0,
    "validationResult" JSONB,
    "performedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "vehicle_catalog_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_catalog_sources_code_key" ON "vehicle_catalog_sources"("code");

-- CreateIndex
CREATE INDEX "vehicle_catalog_sources_type_reusePermission_isActive_idx" ON "vehicle_catalog_sources"("type", "reusePermission", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_catalog_brands_slug_key" ON "vehicle_catalog_brands"("slug");

-- CreateIndex
CREATE INDEX "vehicle_catalog_brands_normalizedName_status_idx" ON "vehicle_catalog_brands"("normalizedName", "status");

-- CreateIndex
CREATE INDEX "vehicle_catalog_brands_status_name_idx" ON "vehicle_catalog_brands"("status", "name");

-- CreateIndex
CREATE INDEX "vehicle_catalog_models_brandId_status_marketStatus_idx" ON "vehicle_catalog_models"("brandId", "status", "marketStatus");

-- CreateIndex
CREATE INDEX "vehicle_catalog_models_normalizedStyle_idx" ON "vehicle_catalog_models"("normalizedStyle");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_catalog_models_brandId_normalizedName_key" ON "vehicle_catalog_models"("brandId", "normalizedName");

-- CreateIndex
CREATE INDEX "vehicle_generations_modelId_startYear_endYear_idx" ON "vehicle_generations"("modelId", "startYear", "endYear");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_generations_modelId_normalizedName_key" ON "vehicle_generations"("modelId", "normalizedName");

-- CreateIndex
CREATE INDEX "vehicle_model_years_generationId_year_idx" ON "vehicle_model_years"("generationId", "year");

-- CreateIndex
CREATE INDEX "vehicle_model_years_status_year_idx" ON "vehicle_model_years"("status", "year");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_model_years_modelId_year_key" ON "vehicle_model_years"("modelId", "year");

-- CreateIndex
CREATE INDEX "vehicle_trims_modelId_status_idx" ON "vehicle_trims"("modelId", "status");

-- CreateIndex
CREATE INDEX "vehicle_trims_generationId_modelYearId_idx" ON "vehicle_trims"("generationId", "modelYearId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_trims_modelYearId_normalizedName_key" ON "vehicle_trims"("modelYearId", "normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_body_types_code_key" ON "vehicle_body_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_fuel_types_code_key" ON "vehicle_fuel_types"("code");

-- CreateIndex
CREATE INDEX "vehicle_specifications_sourceId_idx" ON "vehicle_specifications"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_specifications_trimId_key_key" ON "vehicle_specifications"("trimId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_specifications_modelYearId_key_key" ON "vehicle_specifications"("modelYearId", "key");

-- CreateIndex
CREATE INDEX "vehicle_images_modelId_status_isDefault_idx" ON "vehicle_images"("modelId", "status", "isDefault");

-- CreateIndex
CREATE INDEX "vehicle_images_brandId_modelId_modelYearId_idx" ON "vehicle_images"("brandId", "modelId", "modelYearId");

-- CreateIndex
CREATE INDEX "vehicle_brand_aliases_brandId_idx" ON "vehicle_brand_aliases"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_brand_aliases_normalizedName_key" ON "vehicle_brand_aliases"("normalizedName");

-- CreateIndex
CREATE INDEX "vehicle_model_aliases_modelId_idx" ON "vehicle_model_aliases"("modelId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_model_aliases_brandId_normalizedName_key" ON "vehicle_model_aliases"("brandId", "normalizedName");

-- CreateIndex
CREATE INDEX "vehicle_catalog_imports_status_createdAt_idx" ON "vehicle_catalog_imports"("status", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_catalog_imports_performedByUserId_createdAt_idx" ON "vehicle_catalog_imports"("performedByUserId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_catalog_imports_contentHash_idx" ON "vehicle_catalog_imports"("contentHash");

-- Enforce catalog invariants that Prisma schema relations cannot express.
CREATE UNIQUE INDEX "vehicle_images_one_default_per_model_idx" ON "vehicle_images"("modelId") WHERE "isDefault" = true;
ALTER TABLE "vehicle_specifications" ADD CONSTRAINT "vehicle_specifications_one_parent_check" CHECK (("trimId" IS NULL) <> ("modelYearId" IS NULL));
ALTER TABLE "vehicle_generations" ADD CONSTRAINT "vehicle_generations_year_order_check" CHECK ("startYear" IS NULL OR "endYear" IS NULL OR "startYear" <= "endYear");

-- CreateIndex
CREATE INDEX "vehicles_catalogModelYearId_catalogTrimId_idx" ON "vehicles"("catalogModelYearId", "catalogTrimId");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_catalogModelYearId_fkey" FOREIGN KEY ("catalogModelYearId") REFERENCES "vehicle_model_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_catalogTrimId_fkey" FOREIGN KEY ("catalogTrimId") REFERENCES "vehicle_trims"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_catalogLinkedById_fkey" FOREIGN KEY ("catalogLinkedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_sources" ADD CONSTRAINT "vehicle_catalog_sources_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_brands" ADD CONSTRAINT "vehicle_catalog_brands_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_models" ADD CONSTRAINT "vehicle_catalog_models_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "vehicle_catalog_brands"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_models" ADD CONSTRAINT "vehicle_catalog_models_bodyTypeId_fkey" FOREIGN KEY ("bodyTypeId") REFERENCES "vehicle_body_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_models" ADD CONSTRAINT "vehicle_catalog_models_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_models" ADD CONSTRAINT "vehicle_catalog_models_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_models" ADD CONSTRAINT "vehicle_catalog_models_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_generations" ADD CONSTRAINT "vehicle_generations_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "vehicle_catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_generations" ADD CONSTRAINT "vehicle_generations_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_model_years" ADD CONSTRAINT "vehicle_model_years_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "vehicle_catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_model_years" ADD CONSTRAINT "vehicle_model_years_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "vehicle_generations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_model_years" ADD CONSTRAINT "vehicle_model_years_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "vehicle_catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "vehicle_generations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_modelYearId_fkey" FOREIGN KEY ("modelYearId") REFERENCES "vehicle_model_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_fuelTypeId_fkey" FOREIGN KEY ("fuelTypeId") REFERENCES "vehicle_fuel_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_bodyTypeId_fkey" FOREIGN KEY ("bodyTypeId") REFERENCES "vehicle_body_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trims" ADD CONSTRAINT "vehicle_trims_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_specifications" ADD CONSTRAINT "vehicle_specifications_trimId_fkey" FOREIGN KEY ("trimId") REFERENCES "vehicle_trims"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_specifications" ADD CONSTRAINT "vehicle_specifications_modelYearId_fkey" FOREIGN KEY ("modelYearId") REFERENCES "vehicle_model_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_specifications" ADD CONSTRAINT "vehicle_specifications_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "vehicle_catalog_brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "vehicle_catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "vehicle_generations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_modelYearId_fkey" FOREIGN KEY ("modelYearId") REFERENCES "vehicle_model_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_trimId_fkey" FOREIGN KEY ("trimId") REFERENCES "vehicle_trims"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_images" ADD CONSTRAINT "vehicle_images_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_brand_aliases" ADD CONSTRAINT "vehicle_brand_aliases_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "vehicle_catalog_brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_brand_aliases" ADD CONSTRAINT "vehicle_brand_aliases_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_model_aliases" ADD CONSTRAINT "vehicle_model_aliases_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "vehicle_catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_model_aliases" ADD CONSTRAINT "vehicle_model_aliases_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "vehicle_catalog_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_catalog_imports" ADD CONSTRAINT "vehicle_catalog_imports_performedByUserId_fkey" FOREIGN KEY ("performedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
