import { spawn } from "node:child_process";
import { matchesFile, resultOfScan } from "../lib/governance/scan.mjs";

export async function inspectDocument(data, file) {
  if (!data || data.size > 10485760) throw new Error("Download failed");
  const bytes = Buffer.from(await data.arrayBuffer());
  if (
    data.type.split(";")[0].trim().toLowerCase() !== file.mime_type ||
    !matchesFile(bytes, file)
  ) {
    return "blocked";
  }
  return scan(bytes);
}

function scan(bytes) {
  return new Promise((resolve) => {
    // Do not pass database credentials to the scanner.
    const proc = spawn(
      "clamscan",
      [
        "--no-summary",
        "--alert-encrypted=yes",
        "--alert-exceeds-max=yes",
        "--fail-if-cvd-older-than=3",
        "-",
      ],
      {
        env: { PATH: process.env.PATH },
        timeout: 90000,
        killSignal: "SIGKILL",
      },
    );
    let stdout = "",
      stderr = "";
    proc.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    proc.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    proc.on("error", () => resolve("pending"));
    proc.stdin.on("error", () => resolve("pending"));
    proc.on("close", (code) => resolve(resultOfScan(code, stdout, stderr)));
    proc.stdin.end(bytes);
  });
}
