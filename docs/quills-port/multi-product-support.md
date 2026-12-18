# Support several products in one Albus workspace

Use this setup when one organization operates the support team, customer accounts and inbox. Each product gets a stable address, two feedback boards, and a destination for new private requests. The workspace owns access, billing, customer identity and agent permissions.

## Add a product

1. Enable the workspace portal, feedback and support features you intend to use. For an embedded widget, enable the widget and the relevant tabs and allow the application origin.
2. In **Settings → Branding → Support products**, choose **Manage products → New product**. Managing products requires the workspace settings permission.
3. Choose a name and a permanent slug such as `shots`. Slugs are unique in the workspace. Use 1–48 lowercase letters or digits separated by single hyphens. Up to 100 products, including paused products, can share a workspace.
4. Set the default support team, email brand and public help collection as needed. Choose an unrestricted top-level collection. The brand can supply an accent and logo. Configure and verify the email sending domain before relying on a branded sender.
5. Choose **Create both feedback boards** or **Connect existing boards**. To keep existing links and posts, select one public board and one board whose view permission requires authentication. The boards must belong to this workspace, have no segment or project restriction and be available for assignment. Each board can belong to one product. Saving the product and its board pair is atomic.
6. Save and open the product portal. For an embedded installation, use **Copy widget setup**. Repeat for each product.

The slug and board pair are fixed after creation. A name change leaves all installations working. Changing the default team routes future work without reassigning existing cases.

## Choose what a customer sees

| Destination | Who can read it | Address |
| --- | --- | --- |
| Public feedback | Visitors who can access the portal and board | `/portal/<workspace>/boards/<publicBoardId>?product=shots` |
| Signed-in feedback | Signed-in Albus users allowed by the board | `/portal/<workspace>/boards/<memberBoardId>?product=shots` |
| Private support | The requester and authorized staff | `/portal/<workspace>/support?product=shots` |

The signed-in board can include customers of other products. Direct private questions to support. Existing portal login, board posting permissions, moderation, blocking and rate limits still apply. The customer may need an Albus account even when signed in to the host app. A product slug supplies routing context only. Use separate workspaces for independent customer directories, signing secrets or mutually untrusted staff.

The portal and widget look up the product for the current viewer. The widget uses the API origin and the workspace identifier from the generated setup. Keep signing keys on the server. Use stable, workspace-wide customer identities and include the installation slug when signing proactive messages. See the [widget examples](../../packages/widget/README.md#one-workspace-with-several-support-products).

## Work the shared inbox

Filter conversations and tickets by product or choose unassigned to find legacy requests without a product. Save a view for each queue. Use the `conversation.product` condition with the stable slug to route or tag new conversations. A linked ticket follows its conversation. A new linked follow-up uses the product's current team. The original conversation keeps its history.

Existing integrations that omit the product continue to use workspace defaults. Existing conversations do not acquire a product automatically. Shared portal surfaces such as the roadmap, status page and changelog continue to belong to the organization.

## Roll out safely

1. Test the standard Quills migration against a restored staging database. Apply `0082_support_products.sql` through `pnpm --filter @kaneo/api db:migrate:quills` using the configured migration role. The change adds workspace-scoped tables and a nullable conversation reference. The migration runner also manages indexes. Check index creation and constraint validation before enabling traffic.
2. Deploy the matching API, workers and web client before enabling product links or updating widget installations. Start with one product. Confirm guest and signed-in board visibility with separate sessions.
3. Send a private test request. Confirm the intended team and product in the inbox, then switch to another product and check that the request disappears. Verify a reply, a linked ticket and the sender on a test mailbox before enabling outbound mail.
4. To stop intake, clear **Accept new requests**. Pausing hides the product destinations and blocks new product requests. Existing records remain available to staff. Re-enable the same product to resume intake.
5. For an application rollback, remove product links and widget options before reverting dependent clients and services. Keep the additive schema and existing records. Older clients can still use the general workspace portal. Older servers do not enforce product pauses, so review board access separately before rollback.
