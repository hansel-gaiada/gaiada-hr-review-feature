import { requireHR } from "@/lib/session";
import { frameworkToCsv } from "@/lib/data/questionnaire";

export async function GET() {
  await requireHR();
  const csv = await frameworkToCsv();
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="gaiada-questionnaire.csv"`,
    },
  });
}
