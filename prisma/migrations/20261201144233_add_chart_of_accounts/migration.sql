CREATE TABLE "fin_chart_of_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fin_chart_of_accounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "fin_chart_of_accounts_project_id_code_key"
ON "fin_chart_of_accounts"("project_id", "code");

CREATE INDEX "fin_chart_of_accounts_project_id_category_idx"
ON "fin_chart_of_accounts"("project_id", "category");

ALTER TABLE "fin_chart_of_accounts"
ADD CONSTRAINT "fin_chart_of_accounts_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
