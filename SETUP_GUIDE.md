# Setup Guide — Deploying "Ask about Moiz" on Vercel

This folder is your website (`index.html`, `style.css`, `script.js`, `assets/`) rearranged for Vercel, with the agent backend as a Vercel serverless function.

## What changed from the Netlify version
- `netlify/functions/ask.js` → **`api/ask.js`** (Vercel's convention: any file in `/api` becomes a serverless endpoint automatically, no config needed)
- `netlify.toml` → **`vercel.json`** (sets a 10-second max duration for the function)
- Widget now calls **`/api/ask`** instead of `/.netlify/functions/ask`
- Added `package.json` (marks this as a Node project so Vercel builds the function correctly) and `.gitignore`

## Folder structure
```
index.html
style.css
script.js
me.json                  → agent's knowledge base (edit this when your projects/skills change)
package.json
vercel.json
.gitignore
api/
  ask.js                 → serverless function, calls Claude
assets/
  profile.jpg, favicon.png, resume.pdf   (your existing assets)
  ask-widget.css          → widget styling (uses your existing CSS variables)
  ask-widget.js           → widget behavior, calls /api/ask
```

## Step 1 — Push this folder to GitHub
1. Replace your current repo contents with this folder (or create a new repo — public is fine, see note below).
2. Commit and push.

## Step 2 — Import into Vercel
1. Go to vercel.com → **Add New → Project** → import your GitHub repo.
2. Framework preset: choose **"Other"** (this is plain HTML/CSS/JS, no build step needed).
3. Leave build/output settings at their defaults — Vercel will serve the static files and auto-detect `api/ask.js` as a function.

## Step 3 — Set your API key
In the Vercel project dashboard:
**Settings → Environment Variables**
- Key: `ANTHROPIC_API_KEY`
- Value: your Anthropic API key
- Apply to: Production (and Preview if you want to test on preview deploys too)

Redeploy after adding it — environment variables only apply to new deployments.

## Step 4 — Test on the live deployment
- [ ] "💬 Ask about Moiz" button appears bottom-right
- [ ] Suggestion chips return real, accurate answers
- [ ] A custom question about a real project (e.g. "What is DataGPT?") answers correctly
- [ ] An off-topic question gets a polite redirect, not a hallucinated answer
- [ ] Disable network and ask a question → friendly error message, page stays intact
- [ ] Test on a narrow/mobile browser width
- [ ] Check Vercel's function logs (Project → Deployments → your deployment → Functions) for any runtime errors after testing

## If something breaks
- **404 on `/api/ask`:** confirm the file is at exactly `api/ask.js` at the repo root (not nested under `src/` or similar) — Vercel's convention requires this exact path.
- **"Server is not configured correctly":** `ANTHROPIC_API_KEY` isn't set, or you haven't redeployed since adding it.
- **Function times out / 504:** the 9-second internal timeout plus `vercel.json`'s `maxDuration: 10` should prevent hangs — if you see timeouts, check the Anthropic API status rather than the function itself.
- **Widget doesn't appear:** check browser dev tools console for a 404 on `assets/ask-widget.css` or `assets/ask-widget.js` and confirm both deployed correctly.
- **Answers seem off:** validate `me.json` is still valid JSON (a syntax error there will make the `require()` throw, which the function catches and returns as a 500).

## Cost/safety already built in
- Rate limit: 8 questions per visitor per minute (in-memory per function instance)
- ~800-1,100 tokens per request (system prompt + facts + question + capped 400-token answer)
- 9-second internal timeout, 10-second Vercel function limit — no hanging requests
- Model: `claude-haiku-4-5-20251001` — fast and inexpensive for this Q&A scope
