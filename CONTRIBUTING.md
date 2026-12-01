# Contributing

Improvements to offer accuracy, accessibility, and the first-request experience are welcome.

## Offer updates

1. Use the provider's current official pricing, limits, or program page.
2. Identify whether access is recurring, a one-time trial, or an application-based program.
3. Record material limits, card requirements, eligibility, expiry, and data-use terms. If a requirement is unclear, say so; do not infer "no card" from a signup button.
4. Preserve source and signup URLs, and update `checkedAt` only after actually reviewing the source.
5. Avoid marketing maximums without explaining eligibility. Do not label production access free when the offer is evaluation-only.
6. Run `npm test`, `npm run check`, and `npm run build`.

Prefer adding a precise correction to a small, verifiable directory over expanding it with uncertain offers.

## Code changes

Use Node.js 20 or newer. There are no package dependencies. Run `npm run dev` and test the main experience on desktop and mobile: search, filters, matching, comparison, saved offers, setup progress, model loading, and playground errors. Keep all user-visible copy in English.

Treat provider API responses and localStorage content as untrusted input. Render external text with `textContent` or an escaping helper. Keep the allowlist of free model routes and the output limit intact. Never silently route requests to paid models.

Add behavioral tests for meaningful logic changes. Tests must not require a real API key or make chargeable inference calls. Network-based integration checks should be explicit and separate from `npm test`.

## Secrets

Never include API keys, session tokens, private user data, or real prompts in commits, screenshots, logs, fixtures, issues, or pull requests. Use obvious nonfunctional placeholders in tests. Do not add persistence for playground keys. If a secret is accidentally exposed, revoke it first; deleting the latest copy does not remove it from Git history.

## Pull requests

Explain the user-visible change and the checks you ran. For data corrections, link the official source and mention the date reviewed. For visual changes, include screenshots without personal data.
