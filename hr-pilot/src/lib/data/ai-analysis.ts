import { prisma } from "@/lib/prisma";

export async function getLatestAIAnalysis(userId: string) {
  const row = await prisma.aIAnalysis.findFirst({ where: { userId }, orderBy: { generatedAt: "desc" } });
  if (!row) return null;
  return {
    ...row,
    paragraphs: row.paragraphs as string[],
    strengths: row.strengths as string[],
    growths: row.growths as string[],
  };
}
