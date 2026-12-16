# ADR 0004: Hosted sniping with sealed tokens and a separate worker

## Decision

Radar runs Hosted snipes for anyone who signs in. A user adds a Hetzner connection (an API token for one project) and creates snipes on it. A Node worker, deployed as its own Coolify app with one replica, polls `GET /v1/server_types` every 5 seconds on Radar's own token and fans the result out to every active snipe. It validates and claims with the user's token, reusing hcloud-snipe's `validate()` and `claim()` from its library entry.

Tokens and cloud-init are sealed: the web app encrypts them with the worker's X25519 public key (ECDH with an ephemeral key, HKDF-SHA256, AES-256-GCM, bound to the row by associated data). Only the worker holds the private key. Because the web app cannot open a token after saving it, full validation runs in the worker; a new snipe shows "Checking" until the worker marks it "Watching" or "Invalid".

Limits: 1 active snipe per user (3 until 2026-12-15), 5 servers per snipe, a billing confirmation before a snipe goes live. A connection's sealed token is deleted after 7 days with no checking or watching snipe.

## Consequences

- A breach of the web app or the database alone exposes no tokens. A breach of the worker host exposes every live token.
- The worker must run as exactly one replica: Claims are counted by Hetzner labels before each create, which is safe across restarts but not across concurrent workers.
- The shared poll assumes stock status from `server_types` is the same in every project. Project-specific limits show up as a fatal create error that pauses the snipe.
- hcloud-snipe stays a standalone CLI (its ADR 0002 holds). Radar depends on its library entry, so changes there must stay Node-safe.

## Rationale

Sniping only works with seconds of latency, which the 20-minute availability poll cannot give. A separate worker keeps the private key off the web app. One shared poll keeps API use flat as users grow and spares users' own 3600/hour budgets.
