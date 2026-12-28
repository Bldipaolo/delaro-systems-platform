import PDFDocument from "pdfkit";
import { join } from "node:path";
import type { MonthlyReport } from "./monthly.ts";
import { number } from "../operating/analytics.ts";

const navy = "#071828",
  teal = "#117361",
  muted = "#485F6B",
  rule = "#CEDBD9";
const width = 524,
  left = 44,
  limit = 722;
const clean = (text: string) =>
  text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, " ").trim();

export function reportPdf(report: MonthlyReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // PDFKit loads the initial font before registerFont, even without a first page.
    const bodyFont = join(process.cwd(), "lib/reports/fonts/inter.ttf");
    const doc = new PDFDocument({
      font: bodyFont,
      size: "LETTER",
      margin: 0,
      autoFirstPage: false,
      info: { Title: report.title + " | " + clean(report.organization), Author: "Delaro Systems" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.registerFont("body", bodyFont);
    doc.registerFont("heading", join(process.cwd(), "lib/reports/fonts/manrope.ttf"));
    const logo = join(process.cwd(), "app/(auth)/login/delaro-lockup.png");
    let page = 0,
      y = 0;
    function style(size: number, bold = false, color = navy) {
      return doc
        .font(bold ? "heading" : "body")
        .fontSize(size)
        .fillColor(color);
    }
    function text(
      value: string,
      x: number,
      top: number,
      w: number,
      size = 10,
      bold = false,
      color = navy,
      align: "left" | "right" = "left",
    ) {
      style(size, bold, color).text(clean(value), x, top, { width: w, align, lineGap: 2 });
    }
    function line(top: number) {
      doc
        .moveTo(left, top)
        .lineTo(left + width, top)
        .lineWidth(0.65)
        .strokeColor(rule)
        .stroke();
    }
    function newPage() {
      page++;
      doc.addPage();
      doc.rect(0, 0, 612, 66).fill("#031424");
      doc.image(logo, left, 17, { width: 142 });
      text(
        report.demo ? "ILLUSTRATIVE DEMO" : "MONTHLY REPORT",
        265,
        17,
        303,
        9,
        true,
        "#9CDECD",
        "right",
      );
      text(
        report.title + (report.period.partial ? "  /  To date" : ""),
        265,
        32,
        303,
        12,
        true,
        "#FFFFFF",
        "right",
      );
      line(742);
      text(
        "Delaro Systems   /   " +
          (report.demo ? "Illustrative data" : "Confidential") +
          "   /   Generated " +
          report.generated.slice(0, 10) +
          " UTC",
        left,
        753,
        455,
        8,
        false,
        muted,
      );
      text(String(page).padStart(2, "0"), 510, 752, 58, 9, true, teal, "right");
      y = 84;
      if (page > 1) paragraph(report.organization, 12, true, navy, 12);
    }
    function room(height: number) {
      if (y + height > limit) {
        newPage();
        return true;
      }
      return false;
    }
    function paragraph(value: string, size = 10, bold = false, color = navy, gap = 6) {
      const h = style(size, bold).heightOfString(clean(value), { width, lineGap: 2 });
      room(h);
      text(value, left, y, width, size, bold, color);
      y += h + gap;
    }
    function heading(label: string, following = 25) {
      room(34 + following);
      y += 6;
      line(y);
      y += 8;
      paragraph(label, 13, true, navy, 7);
    }
    newPage();
    paragraph(report.organization, 23, true, navy, 4);
    paragraph(report.period.start + "   –   " + report.period.end + " UTC", 9, false, teal, 10);
    paragraph(report.summary, 11, false, navy, 12);
    const metrics = [
      ["Workflows with runs", number(report.rows.length)],
      ["Runs", number(report.total.runs)],
      ["Success rate", report.success],
      ["Est. time saved", report.time],
    ];
    room(60);
    doc.rect(left, y, width, 53).fill("#EAF5F2");
    metrics.forEach(([label, value], index) => {
      const x = left + 12 + index * 131;
      text(label, x, y + 8, 110, 8.5, false, muted);
      const fontSize = Math.min(16, (16 * 106) / style(16, true).widthOfString(value));
      text(value, x, y + 22, 110, fontSize, true, teal);
    });
    y += 61;
    if (report.rows.length) {
      const tableHeader = () => {
        const peak = Math.max(...report.daily.map((d) => d.runs));
        text("Workflow performance", left, y, 237, 13, true);
        text("Daily runs", 285, y + 4, 66, 8, false, muted);
        const unit = 218 / report.daily.length;
        report.daily.forEach(({ runs }, i) => {
          const h = (16 * runs) / peak;
          doc
            .rect(350 + i * unit, y + 17 - Math.max(h, 1), unit - 2, Math.max(h, 1))
            .fill(runs ? teal : rule);
        });
        y += 26;
        text("Workflow", left, y, 185, 9, false, muted);
        for (const [index, label] of ["Runs", "Failed", "Success rate", "Estimate"].entries()) {
          text(
            label,
            [232, 294, 349, 437][index],
            y,
            [56, 48, 80, 131][index],
            9,
            false,
            muted,
            "right",
          );
        }
        y += 16;
      };
      const rowHeight = (row: MonthlyReport["rows"][number]) =>
        Math.max(
          style(10, true).heightOfString(clean(row.name), { width: 185, lineGap: 2 }),
          style(10).heightOfString(row.estimate, { width: 131, lineGap: 2 }) +
            (row.basis ? style(8).heightOfString(row.basis, { width: 131, lineGap: 2 }) : 0),
        ) + 12;
      room(42 + rowHeight(report.rows[0]));
      tableHeader();
      for (const row of report.rows) {
        const h = rowHeight(row);
        if (room(h)) tableHeader();
        line(y);
        text(row.name, left, y + 6, 185, 10, true);
        text(number(row.runs), 232, y + 6, 56, 10, false, navy, "right");
        text(number(row.failed), 294, y + 6, 48, 10, false, navy, "right");
        text(row.success, 349, y + 6, 80, 10, false, navy, "right");
        text(row.estimate, 437, y + 6, 131, 10, false, navy, "right");
        if (row.basis) text(row.basis, 437, doc.y, 131, 8, false, muted, "right");
        y += h;
      }
    }
    heading("Verified financial impact");
    if (!report.values.length)
      paragraph("No verified financial results for this period.", 10, false, muted);
    for (const value of report.values) paragraph(value.name + "    /    " + value.value, 11, true, teal);
    heading(
      "Issues    /    " + report.opened + " opened, " + report.resolved + " resolved",
      report.issues.length ? 22 : 0,
    );
    for (const item of report.issues) paragraph(item.title + "    /    " + item.detail);
    heading("Improvements delivered");
    if (!report.deliveries.length)
      paragraph("No deployments recorded for this period.", 10, false, muted);
    for (const item of report.deliveries) paragraph(item.date + "    /    " + item.name);
    // Keep the short methodology note with the recommendations, even on long reports.
    const note = report.notes.join(" ");
    const steps = report.recommendations.map((t, i) => i + 1 + ".   " + t);
    const noteHeight = style(8.5).heightOfString(note, { width, lineGap: 2 }) + 18;
    const stepHeight = steps.reduce((sum, t) =>
      sum + style(10).heightOfString(clean(t), { width, lineGap: 2 }) + 6, 0);
    heading("Suggested next steps", stepHeight + noteHeight + 6);
    steps.forEach(t => paragraph(t));
    room(noteHeight);
    y += 5;
    line(y);
    y += 9;
    paragraph(note, 8.5, false, muted);
    doc.end();
  });
}
