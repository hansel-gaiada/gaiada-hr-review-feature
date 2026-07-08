import type { ExportSection } from "@/lib/export/access";
import { ALL_SECTIONS } from "@/lib/export/access";

export function parseSections(param: string | null): ExportSection[] {
  if (!param) return ALL_SECTIONS;
  const requested = param.split(",").map((s) => s.trim()).filter(Boolean) as ExportSection[];
  const valid = requested.filter((s) => ALL_SECTIONS.includes(s));
  return valid.length ? valid : ALL_SECTIONS;
}

export function fileResponse(body: Buffer | string, filename: string, contentType: string): Response {
  // Uint8Array body keeps the Web Response happy across Node/edge typings.
  const payload = typeof body === "string" ? body : new Uint8Array(body);
  return new Response(payload, {
    headers: {
      "content-type": contentType,
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

export function safeSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "employee";
}
