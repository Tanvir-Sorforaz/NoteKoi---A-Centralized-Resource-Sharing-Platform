-- AlterTable
ALTER TABLE "resources" ADD COLUMN     "isProtected" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "resource_stat_events" (
    "id" UUID NOT NULL,
    "resourceId" UUID NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "eventType" TEXT NOT NULL,
    "viewerKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_stat_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_resource_stat_event_type" ON "resource_stat_events"("resourceId", "eventType");

-- CreateIndex
CREATE INDEX "idx_resource_stat_event_version" ON "resource_stat_events"("resourceId", "versionNo");

-- AddForeignKey
ALTER TABLE "resource_stat_events" ADD CONSTRAINT "resource_stat_events_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
