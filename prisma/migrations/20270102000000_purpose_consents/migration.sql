CREATE TABLE "purpose_consents" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "purpose" VARCHAR(32) NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "version" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purpose_consents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "idx_purpose_consents_user_purpose" ON "purpose_consents"("user_id", "purpose", "created_at" DESC, "id" DESC);

ALTER TABLE "purpose_consents" ADD CONSTRAINT "purpose_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "purpose_consents" ADD CONSTRAINT "purpose_consents_purpose_check"
    CHECK ("purpose" IN ('hoc_can_thiet', 'nghien_cuu', 'lien_he', 'ai', 'du_18_tuoi'));
