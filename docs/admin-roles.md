# GP Control roles and GallantDiscoveries mobile workspace

The protected GP Control app has three server-checked roles:

| Role | Visible workspace | API authority |
| --- | --- | --- |
| Owner | Owner, GallantDiscoveries, Website, System, App | Both developer and shop operations; owner notes and activity |
| GallantDiscoveries developer | GallantDiscoveries | Mobile watch drafts and comments for discoveries work |
| Shop admin | Website, System, App | Shop catalogs, settings and their existing approval gates; shop comments |

Cloudflare Access must admit each operator before the app can receive a signed assertion. The Pages environment must also set `OWNER_EMAILS`, `DISCOVERIES_DEVELOPER_EMAILS`, and `SHOP_ADMIN_EMAILS` as comma-separated exact email allowlists. Empty worker lists grant no worker access. Both existing owner emails remain in `OWNER_EMAILS`; owner role includes both workspaces. Every private API verifies the signed Access JWT and its required role. Menu hiding is only presentation.

Never store passwords, one-time codes, Cloudflare credentials, Discord webhook URLs or other secrets in worker notes or repository settings. The Owner menu displays only verified sign-in identities and connection status. New worker email admission needs both the Access policy and the matching Pages allowlist changed together.

The mobile GallantDiscoveries workspace mirrors the private desktop dashboard sections: Running watches, Saved watches, Add a watch, and Needs review. Its Cloudflare D1 watch drafts are separate from the desktop watch registry. The desktop service at `127.0.0.1:8787` is not reachable from a phone; no runner, review inbox, source checker or alert sender is connected by this UI. Connecting them requires a separately reviewed authenticated bridge and a current source-of-truth contract. The UI must keep unknown runtime status as unconnected.

Owner comments attach to a shop product/drop or a mobile watch ID, or to the selected workspace generally. Only owners can create and edit comments. The optional worker email targets one signed-in worker; a blank worker email makes the comment visible to authorised workers in that workspace. Workers read the saved text with their item and have no comment editing controls. The server timestamps changed comments and expires them after 48 hours. Expired comments are filtered from owner and worker reads; they are pruned from the stored payload on the next owner save. Comments never change the underlying item revision or approval eligibility.
