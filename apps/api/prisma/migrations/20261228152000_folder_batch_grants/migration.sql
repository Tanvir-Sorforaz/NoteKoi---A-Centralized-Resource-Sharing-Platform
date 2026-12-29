-- CreateTable
CREATE TABLE "folder_batch_grants" (
    "id" UUID NOT NULL,
    "folderId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "collegeId" UUID NOT NULL,
    "departmentId" UUID NOT NULL,
    "grantedById" UUID NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "folder_batch_grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_folder_batch_grant_folder" ON "folder_batch_grants"("folderId");

-- CreateIndex
CREATE INDEX "idx_folder_batch_grant_session" ON "folder_batch_grants"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "folder_batch_grants_folderId_sessionId_key" ON "folder_batch_grants"("folderId", "sessionId");

-- AddForeignKey
ALTER TABLE "folder_batch_grants" ADD CONSTRAINT "folder_batch_grants_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_batch_grants" ADD CONSTRAINT "folder_batch_grants_sessionId_departmentId_fkey" FOREIGN KEY ("sessionId", "departmentId") REFERENCES "sessions"("id", "departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_batch_grants" ADD CONSTRAINT "folder_batch_grants_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
