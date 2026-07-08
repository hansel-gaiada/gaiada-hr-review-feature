-- AlterTable
ALTER TABLE "Question" ADD CONSTRAINT "Question_competencyId_order_key" UNIQUE ("competencyId", "order");

-- AlterTable
ALTER TABLE "OpenQuestionPrompt" ADD CONSTRAINT "OpenQuestionPrompt_kind_order_key" UNIQUE ("kind", "order");
