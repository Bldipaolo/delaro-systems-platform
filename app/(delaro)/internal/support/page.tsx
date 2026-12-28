import { Desk } from "@/components/support/desk";
import type { Query } from "@/lib/support/data";
export default async function Support({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return (
    <main className="dash support-page">
      <header className="dash-head">
        <div>
          <h1>Support</h1>
          <p>Client conversations across the organizations you manage.</p>
        </div>
      </header>
      <Desk params={await searchParams} internal />
    </main>
  );
}
