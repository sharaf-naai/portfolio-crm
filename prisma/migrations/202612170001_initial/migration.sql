-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" UUID NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ,
    "refreshTokenExpiresAt" TIMESTAMPTZ,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "membershipId" UUID,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agency" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "timeZone" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Agency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "userId" UUID,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'INVITED',
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "grants" JSONB NOT NULL DEFAULT '{}',
    "inviteDigest" TEXT,
    "expiresAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "ownerId" UUID NOT NULL,
    "clientId" UUID,
    "company" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "email" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'NEW',
    "valueMinor" INTEGER NOT NULL,
    "lostReason" TEXT,
    "wonAt" TIMESTAMPTZ,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "ownerId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "service" TEXT,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "clientId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "organizerId" UUID NOT NULL,
    "leadId" UUID,
    "clientId" UUID,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ NOT NULL,
    "endsAt" TIMESTAMPTZ NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,
    "assigneeId" UUID NOT NULL,
    "leadId" UUID,
    "clientId" UUID,
    "title" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "dueAt" TIMESTAMPTZ,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" UUID NOT NULL,
    "leadId" UUID,
    "clientId" UUID,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" UUID NOT NULL,
    "agencyId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" UUID NOT NULL,
    "requestId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_inviteDigest_key" ON "Membership"("inviteDigest");

-- CreateIndex
CREATE INDEX "Membership_agencyId_status_role_idx" ON "Membership"("agencyId", "status", "role");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_agencyId_id_key" ON "Membership"("agencyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_agencyId_userId_key" ON "Membership"("agencyId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_agencyId_email_key" ON "Membership"("agencyId", "email");

-- CreateIndex
CREATE INDEX "Lead_agencyId_ownerId_idx" ON "Lead"("agencyId", "ownerId");

-- CreateIndex
CREATE INDEX "Lead_agencyId_clientId_idx" ON "Lead"("agencyId", "clientId");

-- CreateIndex
CREATE INDEX "Lead_agencyId_ownerId_stage_idx" ON "Lead"("agencyId", "ownerId", "stage");

-- CreateIndex
CREATE INDEX "Lead_agencyId_wonAt_idx" ON "Lead"("agencyId", "wonAt");

-- CreateIndex
CREATE INDEX "Lead_agencyId_createdAt_idx" ON "Lead"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_agencyId_clientId_key" ON "Lead"("agencyId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_agencyId_id_key" ON "Lead"("agencyId", "id");

-- CreateIndex
CREATE INDEX "Client_agencyId_ownerId_idx" ON "Client"("agencyId", "ownerId");

-- CreateIndex
CREATE INDEX "Client_agencyId_name_idx" ON "Client"("agencyId", "name");

-- CreateIndex
CREATE INDEX "Client_agencyId_createdAt_idx" ON "Client"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Client_agencyId_id_key" ON "Client"("agencyId", "id");

-- CreateIndex
CREATE INDEX "Contact_agencyId_clientId_idx" ON "Contact"("agencyId", "clientId");

-- CreateIndex
CREATE INDEX "Contact_agencyId_createdAt_idx" ON "Contact"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_agencyId_id_key" ON "Contact"("agencyId", "id");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_organizerId_idx" ON "Appointment"("agencyId", "organizerId");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_leadId_idx" ON "Appointment"("agencyId", "leadId");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_clientId_idx" ON "Appointment"("agencyId", "clientId");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_status_startsAt_idx" ON "Appointment"("agencyId", "status", "startsAt");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_organizerId_startsAt_idx" ON "Appointment"("agencyId", "organizerId", "startsAt");

-- CreateIndex
CREATE INDEX "Appointment_agencyId_createdAt_idx" ON "Appointment"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_agencyId_id_key" ON "Appointment"("agencyId", "id");

-- CreateIndex
CREATE INDEX "Task_agencyId_assigneeId_idx" ON "Task"("agencyId", "assigneeId");

-- CreateIndex
CREATE INDEX "Task_agencyId_leadId_idx" ON "Task"("agencyId", "leadId");

-- CreateIndex
CREATE INDEX "Task_agencyId_clientId_idx" ON "Task"("agencyId", "clientId");

-- CreateIndex
CREATE INDEX "Task_agencyId_assigneeId_status_dueAt_idx" ON "Task"("agencyId", "assigneeId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "Task_agencyId_createdAt_idx" ON "Task"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Task_agencyId_id_key" ON "Task"("agencyId", "id");

-- CreateIndex
CREATE INDEX "Activity_agencyId_actorId_idx" ON "Activity"("agencyId", "actorId");

-- CreateIndex
CREATE INDEX "Activity_agencyId_leadId_idx" ON "Activity"("agencyId", "leadId");

-- CreateIndex
CREATE INDEX "Activity_agencyId_clientId_idx" ON "Activity"("agencyId", "clientId");

-- CreateIndex
CREATE INDEX "Activity_agencyId_createdAt_idx" ON "Activity"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_agencyId_id_key" ON "Activity"("agencyId", "id");

-- CreateIndex
CREATE INDEX "AuditEvent_agencyId_actorId_idx" ON "AuditEvent"("agencyId", "actorId");

-- CreateIndex
CREATE INDEX "AuditEvent_agencyId_targetType_targetId_idx" ON "AuditEvent"("agencyId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditEvent_agencyId_createdAt_idx" ON "AuditEvent"("agencyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuditEvent_agencyId_id_key" ON "AuditEvent"("agencyId", "id");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_agencyId_ownerId_fkey" FOREIGN KEY ("agencyId", "ownerId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_agencyId_clientId_fkey" FOREIGN KEY ("agencyId", "clientId") REFERENCES "Client"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_agencyId_ownerId_fkey" FOREIGN KEY ("agencyId", "ownerId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_agencyId_clientId_fkey" FOREIGN KEY ("agencyId", "clientId") REFERENCES "Client"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_agencyId_organizerId_fkey" FOREIGN KEY ("agencyId", "organizerId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_agencyId_leadId_fkey" FOREIGN KEY ("agencyId", "leadId") REFERENCES "Lead"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_agencyId_clientId_fkey" FOREIGN KEY ("agencyId", "clientId") REFERENCES "Client"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_agencyId_assigneeId_fkey" FOREIGN KEY ("agencyId", "assigneeId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_agencyId_leadId_fkey" FOREIGN KEY ("agencyId", "leadId") REFERENCES "Lead"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_agencyId_clientId_fkey" FOREIGN KEY ("agencyId", "clientId") REFERENCES "Client"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_agencyId_actorId_fkey" FOREIGN KEY ("agencyId", "actorId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_agencyId_leadId_fkey" FOREIGN KEY ("agencyId", "leadId") REFERENCES "Lead"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_agencyId_clientId_fkey" FOREIGN KEY ("agencyId", "clientId") REFERENCES "Client"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_agencyId_actorId_fkey" FOREIGN KEY ("agencyId", "actorId") REFERENCES "Membership"("agencyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;


ALTER TABLE "Membership" ADD CHECK ("role" IN ('ADMIN','EMPLOYEE') AND "status" IN ('INVITED','ACTIVE','INACTIVE'));
ALTER TABLE "Lead" ADD CHECK ("valueMinor" >= 0 AND stage IN ('NEW','QUALIFIED','PROPOSAL','WON','LOST')
 AND (stage='WON')=("clientId" IS NOT NULL) AND (stage='WON')=("wonAt" IS NOT NULL)
 AND (stage='LOST')=("lostReason" IS NOT NULL));
ALTER TABLE "Activity" ADD CHECK (num_nonnulls("clientId","leadId") = 1);
ALTER TABLE "Appointment" ADD CHECK ("startsAt"<"endsAt" AND num_nonnulls("clientId","leadId")<=1 AND status IN ('SCHEDULED','COMPLETED','CANCELLED'));
ALTER TABLE "Task" ADD CHECK (num_nonnulls("clientId","leadId")<=1 AND status IN ('TODO','IN_PROGRESS','DONE') AND priority IN ('LOW','MEDIUM','HIGH','URGENT') AND (status='DONE')=("completedAt" IS NOT NULL));
ALTER TABLE "Contact" ADD CHECK (num_nonnulls(email,phone)>0);
