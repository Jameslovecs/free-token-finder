# TokenTrail — Free Token Finder

Find a free AI API offer that fits your project, understand its limits, and make your first request.

**Website:** https://free-token-finder-james.jamesbonds520.chatgpt.site  
**Source:** https://github.com/Jameslovecs/free-token-finder

TokenTrail is a static, dependency-free application. Browsing, matching, comparing, and saving offers require no account or API key. The optional playground calls OpenRouter directly using a key you provide.

## What you can do

- Search official-source-backed offers by provider, capability, and offer type.
- Distinguish recurring free tiers from one-time trials and startup applications.
- Match offers to your requirements, including no-card and recurring-only preferences.
- Compare offers and save a shortlist locally in your browser.
- Follow provider setup checklists.
- Browse live, zero-priced `:free` models from OpenRouter.
- Copy JavaScript, Python, or curl examples with environment-based credentials.
- Try a free model with your own OpenRouter key; output is capped at 512 tokens per request.

## Run locally

Install Node.js 20 or newer. There are no npm dependencies to install.

```sh
git clone https://github.com/Jameslovecs/free-token-finder.git
cd free-token-finder
npm run dev
```

Open http://127.0.0.1:4187. Use a local server rather than opening `index.html` directly because the application uses ES modules and fetches its offer data.

```sh
npm test        # Business logic and generated JavaScript examples
npm run check  # JavaScript syntax checks
npm run build  # Validate deployable static files
```

## Make your first API call

1. Open the website and find the OpenRouter offer.
2. Follow its official signup link and create your own API key.
3. Choose a free model in the playground, enter the key and a short prompt, and run the request.
4. Clear the key or reload the page when finished.

The website has no shared API key and does not issue free credits. Account eligibility, rate limits, model availability, and provider policies still apply. It never automatically selects a paid model or upgrades a provider account.

For the downloaded/copied code examples, set the key in your local environment. This shell example avoids putting the secret itself in command history:

```sh
read -r -s -p "OpenRouter API key: " OPENROUTER_API_KEY
export OPENROUTER_API_KEY
printf '\n'
# Run your copied JavaScript, Python, or curl example here.
unset OPENROUTER_API_KEY
```

The example above uses Bash. Do not paste a real key into source code or a GitHub issue.

## Privacy and security

- The playground key is held only in the current page's memory. It is not written to localStorage, cookies, a database, or the repository.
- The browser sends the key and prompt directly to `https://openrouter.ai`. OpenRouter and the selected model provider process requests under their own policies.
- Saved offers and setup progress are stored in your browser. They do not sync between devices.
- There is no application analytics or application backend. Hosting providers may retain normal HTTP access logs.
- The app does not automatically retry through a paid model. Free does not imply unlimited capacity or a production service-level agreement.
- Keys are still accessible to the browser while a page is open. Use your own trusted device, limit key permissions/spend where the provider supports it, and revoke unused keys.
- `.env` files are ignored. No credentials are required to build or host the website.

## Data and maintenance

Offer information is manually researched from official provider pages. Each offer includes a source link and a last-checked date. Check the source before relying on a quota or submitting an application. A free-tier label describes the specific offer, not every model or product sold by that provider.

The OpenRouter model catalog is fetched on demand. Only models with a `:free` ID and explicitly zero input/output token prices are admitted. A catalog listing is not a guarantee of current capacity. Catalog or inference requests may fail because of network/CORS restrictions, account eligibility, provider outages, or exhausted quotas.

To update offers, edit the JSON data in `dist/`, retain official evidence links, and rerun the validation and tests. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Hosting

The deployable website is the `dist/` directory. It can be hosted by any HTTPS static host with no database, server, or build dependencies. The `.openai/hosting.json` file identifies the Sites deployment used for the live URL above. When creating a separate Sites project, use its own project ID; do not deploy into the existing project's identity.

For GitHub Pages, publish `dist/` as the Pages artifact through GitHub Actions. All application asset URLs are relative so a repository subpath is supported. A public repository can use GitHub Pages' free offering, subject to GitHub's current limits. Do not configure billing or paid infrastructure without the owner's approval.

## Verification and current limits

Automated tests cover offer matching/filtering, malformed catalog data, unsafe model identifiers, bounded request construction, errors, and generated JavaScript execution with a mocked provider.

Manual browser checks verified search, saving offers, setup checklist persistence, comparison, matching, and mobile layout without horizontal overflow. The live catalog loaded 11 free model variants during verification; its count can change. A real API request with an intentionally invalid key verified the rejected-key error path. Successful authenticated inference has not been verified because no provider key was supplied. No shared key is included, and automated tests do not contact an authenticated inference endpoint.

This release does not automatically claim offers, verify startup eligibility, track remaining provider balances, send reminders, or sync saved data across devices. The setup checklist records your progress; it does not inspect your provider account.

## License

MIT. Provider names identify the services listed; TokenTrail is an independent project and does not imply provider endorsement.
