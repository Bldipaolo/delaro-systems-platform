import Link from "next/link";
export const metadata = { title: "Privacy notice | Delaro Systems" };

export default function PortalNotice() {
  return (
    <main className="governance gov-solo">
      <nav>
        <Link href="/login">Delaro Systems · Sign in</Link>
        <Link href="/account/legal">Legal center</Link>
      </nav>
      <p className="eyebrow">Client workspace</p>
      <h1>Privacy notice</h1>
      <p>
        This notice explains how Delaro Systems handles information in the client portal. Your organization’s engagement
        documents set the scope of services and any specific data handling
        requirements.
      </p>
      <section>
        <h2>What the portal handles</h2>
        <p>
          Delaro uses account details, organization memberships, roles and
          session cookies to authenticate you and control access. Your
          organization and its authorized users provide workflow events,
          measurements, business records, decisions and files so Delaro can
          operate, support and report on the engagement.
        </p>
        <p>
          We record security and activity information for troubleshooting and
          accountability. Agreement receipts link your account and workspace to
          a version and time. Request history includes your message and our
          replies. We record which notifications you have read to show you new updates.
        </p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <p>
          Access depends on workspace membership and role. Shared records can be
          visible to other members. Delaro staff assigned to your workspace may
          access records to deliver services. Support conversations are visible
          to the requester and Delaro staff assigned to that workspace. Privacy requests are visible in
          the portal to the requester and Delaro administrators for that
          workspace.
        </p>
        <p>
          Vercel hosts the application. Supabase provides authentication,
          database and private file storage. Connected workflows may use n8n and
          other providers selected for the engagement. Ask your administrator
          for the applicable provider list, locations and retention schedule.
        </p>
      </section>
      <section>
        <h2>Using the workspace</h2>
        <p>
          Use your own account, share only material you are authorized to
          provide and keep passwords, API keys and unapproved sensitive data out
          of files and requests. Report suspicious activity promptly.
        </p>
        <p>
          Some engagements use AI to classify, summarize or draft work. Check
          sources and follow the human review steps agreed for your workflow.
          Only authorized people should approve commitments, payments or
          decisions affecting a person.
        </p>
        <p>
          Workflow reports describe recorded events. A per-run estimate can
          include unsuccessful runs. It estimates gross manual effort or modeled
          value. Check the underlying evidence before relying on a figure as
          realized savings or acting on automated output.
        </p>
      </section>
      <section>
        <h2>Retention and your choices</h2>
        <p>
          Closing access leaves stored records in place. Deletion is reviewed
          against the engagement, applicable law, preservation obligations and
          backup cycles. Agreement receipts and audit records can outlast your
          account access.
        </p>
        <p>
          Use the <Link href="/account/legal#requests">privacy request form</Link> to request
          access, export, correction or deletion, object to a use or report a
          security concern. If you cannot sign in, contact your organization’s
          administrator or the Delaro representative listed in your invitation
          or engagement agreement.
        </p>
      </section>
    </main>
  );
}
