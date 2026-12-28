# Client support and notifications

**Get help** accepts problems, change requests and questions. A shared workflow is optional. Opening Get help from a workflow selects it automatically. Only the person who opened a request and active Delaro staff assigned to that organization can see the conversation. Read-only members can read existing conversations and manage their own notification read state. Local demo mode has no delivery.

**Internal → Support** lists requests for organizations where you have an active Delaro role. The header counter and Needs reply filter show open requests. Replies are visible to the requester. Resolve with a final reply. A follow-up reopens a resolved request. A request never authorizes or applies a workflow change. Direct privacy requests to the Legal center.

**Notifications** shows one current item per answered or resolved request and per shared, non-dismissed incident. New replies, published incident updates and status changes can make an item unread. Opening a notification or marking the page read saves a receipt for that member and version. Responding to a request returns it to the Delaro queue. Withdrawn incidents disappear. The bell count refreshes on navigation, on return to the tab and every minute while visible. Conversations refresh when reopened. There are no emails, browser pushes or changes to incident delivery rules.

## Deployment and checks

Apply the support_and_notifications migration before deploying the application. It adds tables, views, an incident update index and a guarded RPC. Existing shared incidents can appear immediately. No new provider, key or worker is needed. Roll back the UI first if necessary. Preserve request history.

- Run the SQL file in supabase/tests/support_and_notifications.sql with an administrative connection on a disposable migrated database. It rolls back its fixtures.
- Run npm test, npm run typecheck and npm run build.
- In separate browser profiles, send a workflow change request as a client, reply as assigned staff, open the bell, follow up, resolve and reopen. Confirm a second member cannot open the thread and a client cannot load the internal queue.
- Verify a private incident stays absent until published, mark its notification read, publish an update, then withdraw the incident. Check each member's read state separately.
