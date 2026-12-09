# Screenshot phase

This is SKILL.md's **Screenshots** section — read it once the PR exists and **Publish** classified the diff as visual. It needs the base branch from **Orient** and the PR number from **Publish**; substitute both as literals, since shell state doesn't carry between commands.

The flow: decide what to capture → capture the branch → capture the same paths on the base → compare → post one `## Screenshots` PR comment through `github-pr-images`. Screenshots go in a **comment**, never the PR body, so the summary stays first and recaptures don't churn the description.

Run `github-pr-images`' preflight first. **When it says this session can't post, capture anyway**, then send the user the PNGs and the body file and say why posting failed — post nothing else in its place.

## 1. Decide which pages to capture

Ask `github-pr-images` for the current `## Screenshots` comment body, if there is one.

- New PR, or no `## Screenshots` comment → every page the whole branch diff affects.
- Existing comment → only pages a commit since the last capture changed, plus newly affected ones. Nothing moved → return the PR URL.

From the changed files:

- `_layouts/default.html`, `_includes/menu-header.html`, `assets/css/**`, `assets/js/**`, a CDN bump → shared by everything: `/`, one post, one page (`/about.html`)
- `_layouts/post.html` → a post with an image and one without
- `_layouts/page.html` / `_pages/<x>.md` → that page (`/<x>.html`)
- `index.html`, `_includes/main-loop-card.html` → `/` (and `/page2/` when pagination changed)
- `404.html` → `/404.html`
- A Jekyll, plugin or Sass upgrade → every page: list them with `find _site -name '*.html' | sed 's|^_site||; s|index.html$||'` after the build

Post paths are `/<slugified-title>/` (`permalink: "/:title/"`).

## 2. Build and serve both sides

The branch, from the repo root, on port 4100:

```bash
JEKYLL_ENV=production bundle exec jekyll build -d tmp/screenshots/site-branch
bundle exec jekyll serve --skip-initial-build --no-watch -d tmp/screenshots/site-branch --port 4100
```

**Check the base's toolchain first**: `git diff --quiet origin/main HEAD -- .tool-versions Gemfile.lock`. When it differs, don't build the base — mise would compile the base's Ruby for minutes, and its gems may not install. Capture **https://sethandali.com** as the base instead (it's what `main` deploys) and label it `live` in step 4.

Otherwise build the base in a separate worktree, so the user's checkout never changes branch, on port 4101:

```bash
git worktree add --detach tmp/screenshots/base origin/main
cd tmp/screenshots/base && JEKYLL_ENV=production bundle exec jekyll build -d ../site-base
bundle exec jekyll serve --skip-initial-build --no-watch -d tmp/screenshots/site-base --port 4101
```

Run the `serve` commands in the background and poll `curl -fs localhost:4100/` (and 4101) until they answer.

## 3. Capture and compare

One-time setup (into the gitignored `tmp/`):

```bash
npm install --prefix tmp/playwright playwright pixelmatch pngjs
npx --prefix tmp/playwright playwright install chromium
```

Then:

```bash
node .claude/skills/pr/assets/screenshots.mjs shoot http://localhost:4100 tmp/pr_screenshots/branch / /about.html /wedding/
node .claude/skills/pr/assets/screenshots.mjs shoot http://localhost:4101 tmp/pr_screenshots/base / /about.html /wedding/
node .claude/skills/pr/assets/screenshots.mjs compare tmp/pr_screenshots/base tmp/pr_screenshots/branch tmp/pr_screenshots/diff
```

Any `JS ERROR` line on the branch that the base doesn't have is a bug to fix before posting. **Look at every branch PNG** (Read it) — a 200 that rendered unstyled or with a broken image still passes the script.

For an interaction (the mobile nav toggle, a modal), write a short Playwright script under `tmp/` alongside the shoot — same `createRequire(path.resolve("tmp/playwright/package.json"))` trick — and capture the opened state.

Then stop both servers and `git worktree remove --force tmp/screenshots/base`.

## 4. Compose the Screenshots comment and hand it to `github-pr-images`

**A long post at 2x is too big to upload** (a 2560×16666, 14 MB PNG gets a 422). Shrink any shot over ~5 MB first: `magick <x>.png -resize 50% -quality 82 <x>.jpg`, then reference the `.jpg`.

Each `src` is the PNG's repo-relative path; `github-pr-images` uploads each and swaps in its asset URL. First line is always `## Screenshots` — the handle it's found by next time.

**When `compare` said a page is `same` at both widths, don't post its images** — two identical captures say less than a line. List those pages in one sentence instead: `No visual change (pixel-identical, desktop and mobile): /, /about.html, /wedding/`.

For pages that changed:

```markdown
## Screenshots

### <url-path>

| Desktop | Mobile |
| --- | --- |
| <img src="tmp/pr_screenshots/base/<slug>-desktop.png" width="500"> | <img src="tmp/pr_screenshots/base/<slug>-mobile.png" width="250"> |
| main 👆 | this branch 👇 |
| <img src="tmp/pr_screenshots/branch/<slug>-desktop.png" width="500"> | <img src="tmp/pr_screenshots/branch/<slug>-mobile.png" width="250"> |
```

A page the base doesn't have gets only the branch row, no indicator row. Headers are always `| Desktop | Mobile |`.

**A recapture replaces, never appends.** When updating, replace the `### <url-path>` block for each recaptured page and keep every other block as it is — you hand back the whole body. No dated "after merging main" sections.

Return the PR URL.
