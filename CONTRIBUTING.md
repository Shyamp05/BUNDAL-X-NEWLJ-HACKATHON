# Contributing to Restaurant Bundal OS

Thanks for contributing! This project deploys straight to **Vercel** from `main`, so every change merged to `main` should stay clean, verified, and secret-free.

## Branching Strategy
- **`main`** — Production branch (auto-deployed to Vercel). Protected by CI.
- **Feature branches** — `feat/<short-name>` (e.g., `feat/split-upi-tip`)
- **Bugfix branches** — `fix/<short-name>` (e.g., `fix/voice-naan-alias`)
- **Docs / chores** — `docs/<short-name>` or `chore/<short-name>`

```bash
git checkout main
git pull origin main
git checkout -b feat/my-change
```

## Commit Convention
Use concise, imperative [Conventional Commits](https://www.conventionalcommits.org/):
- `feat: add table merge modal`
- `fix: handle offline weather fallback`
- `docs: update README model defaults`
- `chore: update CI verification suite`

## Before Pushing or Opening a PR
Run the zero-dependency verification suite:

```bash
node scripts/verify.mjs
```

It checks:
1. JS syntax across all 7 source modules
2. JSON validity (`manifest.json`, `bundals.com-assets/assets.json`)
3. Static `./bundals.com-assets/...` file existence
4. Secret/API-key leak patterns
5. Unit tests (monotonic IDs, recipe precision, `86'd` guard, Hinglish/STT parser, QR SVG)

## Security Rule
- **Never commit API keys, `.env` files, or private customer data.**
- Google AI Studio keys are entered at runtime in **Settings** and stored strictly in browser `localStorage`.

## Releasing a Version
Tag milestones on `main` using Semantic Versioning:

```bash
git tag -a v1.1.0 -m "Release v1.1.0: short summary"
git push origin main --tags
```
