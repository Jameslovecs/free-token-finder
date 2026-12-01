# Security

TokenTrail is a static client application. API keys entered in the playground are sent directly to `https://openrouter.ai/api/v1/chat/completions` using an Authorization header. They are not written to local storage, exported, included in generated examples, or sent to our hosting service. Keys are removed from the input on page exit. A running request can retain its key until the request finishes; reload to discard all page memory.

The app has no third-party scripts, dependencies, analytics, or server-side credential store. A content security policy restricts scripts to the same origin and network connections to the same origin and OpenRouter. User and API response text is escaped or assigned via textContent. The playground rejects paid model IDs and limits output to 512 tokens. Provider quotas and data policies still apply.

Do not commit keys, `.env` files, private exports, or account screenshots. Public issues must not contain secrets. For a vulnerability, use GitHub's private vulnerability reporting if available; otherwise contact the repository owner without posting exploit details publicly.

Provider and hosting accounts remain the owner's responsibility. No guarantee of provider uptime, free-tier eligibility, or indefinite free availability is made.
