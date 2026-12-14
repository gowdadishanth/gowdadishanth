# GitSkin Terminal — Setup & Customization Guide

Your GitHub Profile Skin is self-contained, zero-dependency, and auto-updating via GitHub Actions.

## 1. Personalize Your Config
Edit `gitskin.config.json`:
- Set `"username"` to your exact GitHub handle (replacing `"YOUR_USERNAME"`).
- Update `"displayName"`, `"role"`, `"location"`, `"status"`, `"bio"`, `"stack"`, and `"socials"`.
- Update the social links at the bottom of `README.md` to match your handle/links.

## 2. Choose a Terminal Theme Preset
Edit `"theme"` in `gitskin.config.json` or pass `--theme=<preset>` when running locally:
- `"phosphor"` — Classic phosphor green (`#00FF66`) + amber (`#FFB000`) CRT (default)
- `"amber"` — Warm amber mainframe (`#FFB000`) + phosphor highlights
- `"cyber"` — Electric cyan (`#00F0FF`) + matrix green

Regenerate SVGs locally anytime:
```bash
node scripts/generate-gitskin.mjs
```
Or force a live GitHub API pull:
```bash
node scripts/generate-gitskin.mjs --fetch
```

## 3. Deploy to Your GitHub Profile
1. Create a public GitHub repository named **exactly the same as your GitHub username** (e.g., `octocat/octocat`).
2. Copy all files from `gitskin-terminal` into that repository and push to `main`.
3. In your repository **Settings → Actions → General**, ensure **Workflow permissions** is set to **Read and write permissions** so the `.github/workflows/update-gitskin.yml` action can refresh your SVGs every 12 hours automatically.
