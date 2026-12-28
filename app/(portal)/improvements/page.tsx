import { ImprovementsWorkspace } from "@/components/improvements/improvements-workspace";
import { getClientImprovements } from "@/lib/data/improvements";

import { getImprovementApprovals } from "@/lib/data/decisions";
import { needsAttention } from "@/lib/decisions/types";

export default async function ImprovementsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const [improvements, requests] = await Promise.all([
    getClientImprovements(),
    getImprovementApprovals(),
  ]);
  const visible = new Set(improvements.map((item) => item.id));
  const approvals = requests.filter(
    (request) =>
      request.kind === "approval" &&
      request.relatedImprovementId &&
      visible.has(request.relatedImprovementId) &&
      request.canRespond &&
      needsAttention(request),
  );
  const requestedId = (await searchParams).id;
  const initialId = improvements.some((item) => item.id === requestedId)
    ? requestedId
    : (approvals[0]?.relatedImprovementId ?? improvements[0]?.id);
  return (
    <ImprovementsWorkspace
      improvements={improvements}
      initialId={initialId}
      approvals={approvals}
    />
  );
}
