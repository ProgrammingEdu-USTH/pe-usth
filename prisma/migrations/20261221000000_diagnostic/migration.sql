-- BÀI CHẨN ĐOÁN (T-11). CHỈ THÊM: bốn bảng mới, không đụng bảng nào có sẵn (DB dùng chung với bản Django).
--
-- Vì sao bảng riêng mà không dùng `quizzes`: `GET /quizzes/:id` và `POST /quizzes/:id/submit` nhận mọi hàng
-- của `quizzes` và trả đáp án sau khi nộp. Chủ dự án chốt bảng riêng ngày 20/12/2026 (#106 điểm 6).
--
-- Migration này KHÔNG nạp câu hỏi nào: kho đề không nằm trong repo. Người có quyền nạp đề đã được giảng viên
-- duyệt (T-10) vào DB sau khi migration đã chạy.
--
-- Phải `npm run migrate:deploy` lên DB production TRƯỚC khi bản code có module diagnostic chạy ở đó.
-- CreateTable
CREATE TABLE "diagnostic_forms" (
    "form" VARCHAR(16) NOT NULL,
    "version" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "minutes" SMALLINT NOT NULL,
    "rubric_version" VARCHAR(32) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_forms_pkey" PRIMARY KEY ("form","version")
);

-- CreateTable
CREATE TABLE "diagnostic_items" (
    "id" SERIAL NOT NULL,
    "form" VARCHAR(16) NOT NULL,
    "form_version" INTEGER NOT NULL,
    "item_key" VARCHAR(32) NOT NULL,
    "position" SMALLINT NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "dimension" VARCHAR(24) NOT NULL,
    "skill" VARCHAR(64) NOT NULL,
    "difficulty" SMALLINT NOT NULL,
    "rubric_version" VARCHAR(32) NOT NULL,
    "prompt" JSONB NOT NULL,
    "answer" JSONB NOT NULL,
    "content_hash" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_attempts" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "form" VARCHAR(16) NOT NULL,
    "form_version" INTEGER NOT NULL,
    "rubric_version" VARCHAR(32) NOT NULL,
    "scoring_version" VARCHAR(32) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'started',
    "supervision" VARCHAR(24) NOT NULL DEFAULT 'unsupervised',
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline_at" TIMESTAMPTZ(6) NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),
    "late" BOOLEAN NOT NULL DEFAULT false,
    "result" JSONB,

    CONSTRAINT "diagnostic_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_responses" (
    "id" SERIAL NOT NULL,
    "attempt_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "item_id" INTEGER NOT NULL,
    "outcome" VARCHAR(12) NOT NULL,
    "score_num" SMALLINT NOT NULL,
    "score_den" SMALLINT NOT NULL,
    "given" JSONB,
    "rubric_version" VARCHAR(32) NOT NULL,
    "observed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_items_form_form_version_item_key_key" ON "diagnostic_items"("form", "form_version", "item_key");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_items_form_form_version_position_key" ON "diagnostic_items"("form", "form_version", "position");

-- CreateIndex
CREATE INDEX "diagnostic_attempts_form_form_version_idx" ON "diagnostic_attempts"("form", "form_version");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_attempts_user_id_form_form_version_key" ON "diagnostic_attempts"("user_id", "form", "form_version");

-- CreateIndex
CREATE INDEX "diagnostic_responses_user_id_idx" ON "diagnostic_responses"("user_id");

-- CreateIndex
CREATE INDEX "diagnostic_responses_item_id_idx" ON "diagnostic_responses"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "diagnostic_responses_attempt_id_item_id_key" ON "diagnostic_responses"("attempt_id", "item_id");

-- AddForeignKey
ALTER TABLE "diagnostic_items" ADD CONSTRAINT "diagnostic_items_form_form_version_fkey" FOREIGN KEY ("form", "form_version") REFERENCES "diagnostic_forms"("form", "version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_form_form_version_fkey" FOREIGN KEY ("form", "form_version") REFERENCES "diagnostic_forms"("form", "version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_responses" ADD CONSTRAINT "diagnostic_responses_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "diagnostic_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_responses" ADD CONSTRAINT "diagnostic_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_responses" ADD CONSTRAINT "diagnostic_responses_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "diagnostic_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Ràng buộc mà Prisma không mô tả được, đặt ở DB để một bản ghi sai không lọt vào dù đi đường nào.
-- Mỗi form chỉ một version đang mở cho lượt mới.
CREATE UNIQUE INDEX "diagnostic_forms_one_active_per_form" ON "diagnostic_forms"("form") WHERE "active";

ALTER TABLE "diagnostic_items" ADD CONSTRAINT "diagnostic_items_kind_check"
    CHECK ("kind" IN ('mcq', 'trace', 'parsons'));
ALTER TABLE "diagnostic_items" ADD CONSTRAINT "diagnostic_items_dimension_check"
    CHECK ("dimension" IN ('doc_code', 'viet_code', 'debug', 'giai_quyet', 'chuyen_giao'));
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_status_check"
    CHECK ("status" IN ('started', 'submitted'));
ALTER TABLE "diagnostic_attempts" ADD CONSTRAINT "diagnostic_attempts_supervision_check"
    CHECK ("supervision" IN ('unsupervised', 'unsupervised_timed', 'supervised_in_person'));
ALTER TABLE "diagnostic_responses" ADD CONSTRAINT "diagnostic_responses_outcome_check"
    CHECK ("outcome" IN ('skipped', 'incorrect', 'partial', 'correct'));
ALTER TABLE "diagnostic_responses" ADD CONSTRAINT "diagnostic_responses_score_check"
    CHECK ("score_den" > 0 AND "score_num" >= 0 AND "score_num" <= "score_den");
