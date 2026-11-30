ALTER TABLE "storymate_v2"."User" ADD COLUMN "authId" TEXT;
CREATE UNIQUE INDEX "User_authId_key" ON "storymate_v2"."User"("authId");
