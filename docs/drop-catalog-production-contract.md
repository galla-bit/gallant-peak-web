# Gallant Peak drop catalog: production save and approval

Status: implementation contract, **not deployed**. Current approved target scope: Website Shop catalog and its Latest Drops tab. Discord Shop announcements will be configured after the owner creates a dedicated webhook; it is not a current approval destination. The current `#/admin` is a public static preview on GitHub Pages; its local browser draft is not an authenticated service. No approval action may be enabled until this contract is implemented and qualified on an HTTPS server.

## Owner flow

1. Owner opens the dashboard through the production sign-in provider. A server session uses a Secure, HttpOnly, SameSite cookie, a CSRF token and an explicit Gallant Peak owner/admin grant. A valid identity without that grant receives no admin capability.
2. Website → Upcoming drops loads the saved draft and its revision. The owner edits fields, then presses **Save draft**. The server validates the catalog, writes a new revision, and returns that revision. An optimistic `If-Match` check prevents overwriting another edit.
3. **Review approval** opens a dialog that shows the exact immutable catalog snapshot, price, visibility/launch timing and each enabled destination. The owner must explicitly click **Confirm approval** after reviewing the message. There is no automatic publish on an edit or draft save.
4. The server rechecks session, grant, CSRF, revision and destination policy. It atomically records the approved catalog version and a durable outbox entry per destination, keyed by an idempotency key. Retries of the same key return the same approval record.
5. The dashboard shows each destination status separately: pending, delivered or failed. Approval is not reported as delivered until the destination acknowledges it. Failed delivery can be retried without a second announcement. The website catalog must respect the launch gate; approval alone must not open orders.
6. The owner can edit a new draft revision after approval; the approved snapshot stays immutable until a separate approval. An audit record stores who approved which revision, when, and the destination results.

## Suggested same-origin API

- `GET /api/admin/v1/session`: authentication state, CSRF token, owner capability and enabled destination names. No secrets.
- `GET /api/admin/v1/drops`: server drafts, revisions, approved versions and delivery status.
- `PUT /api/admin/v1/drops/{id}`: validated draft body, `If-Match` revision and CSRF token; returns new revision.
- `POST /api/admin/v1/drops/{id}/approve`: revision, chosen destination IDs, explicit publish timing and idempotency key; returns approval ID and per-destination queued status.
- `GET /api/admin/v1/approvals/{id}`: authoritative per-destination status.

Only server-side code can call Discord webhooks or future shop/app connectors. Webhook URLs and provider credentials live in server secrets, never Vite variables, browser storage, Git history, API responses or client logs.

## Destination boundaries

- Website Shop: publish an approved public projection when the website launch gate is open. Pending sizes/colours remain unpublished or clearly unavailable. Checkout remains independently gated.
- Discord (later): send one approved announcement to the dedicated Shop webhook after it is created and verified. Never request or paste the webhook URL in public source or chat. Send one approved announcement to a configured Gallant Peak announcements channel. Use a server-owned webhook or bot, acknowledgement, rate-limit handling and idempotency. Do not reuse the TCG qualification review webhook.
- App/TCG Hunt, Shopify and other destinations: add only after the target and its authorization/publishing contract are explicitly identified. A destination is shown in the confirmation dialog only when configured and verified.

## Deployment prerequisites

GitHub Pages cannot run these endpoints. Host the dashboard and API on an HTTPS application origin (or migrate the whole site to a supported full-stack host), provision a database and production OIDC client, decide the owner identities/grants, and configure destination secrets and launch gates. The existing retailer API is explicitly unqualified for operational login and has no admin HTTP endpoints; do not repurpose its retailer capability as an owner grant. Keep the static preview fail-closed until a production service passes authentication, authorization, CSRF, concurrency, idempotency and delivery tests.
