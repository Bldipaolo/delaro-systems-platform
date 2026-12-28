import { loadMonthlyReport } from "@/lib/data/monthly-report";
import { reportPdf } from "@/lib/reports/pdf";
import { getCurrentUserContext, isSupabaseConfigured } from "@/lib/auth/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (isSupabaseConfigured() && !(await getCurrentUserContext()))
    return new Response("Workspace access required.", { status: 403, headers });
  const months = new URL(request.url).searchParams.getAll("month");
  const report = months.length > 1 ? null : await loadMonthlyReport(months[0]);
  if (!report) return new Response("Choose a month from Reports.", { status: 400, headers });
  const pdf = await reportPdf(report);
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Delaro-${report.demo ? "demo-" : ""}${report.period.month}.pdf"`,
    },
  });
}
