const headers = {
  "application/pdf": "255044462d",
  "image/jpeg": "ffd8ff",
  "image/png": "89504e470d0a1a0a",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "504b0304",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "504b0304",
};

export function validObject(file) {
  const [org, name, ...extra] = file.storage_path.split("/");
  return (
    org === file.organization_id &&
    !extra.length &&
    /^[a-f0-9-]{36}\.(pdf|jpg|jpeg|png|xlsx|docx)$/.test(name)
  );
}

export function matchesFile(bytes, file) {
  const header = headers[file.mime_type];
  return (
    typeof header === "string" &&
    bytes.length === Number(file.size_bytes) &&
    bytes.length <= 10485760 &&
    bytes.subarray(0, 8).toString("hex").startsWith(header)
  );
}

export function resultOfScan(code, stdout, stderr) {
  if (code === 1) return "blocked";
  if (code === 0 && !stderr.trim() && /^stdin: OK$/.test(stdout.trim()))
    return "clean";
  return "pending";
}
