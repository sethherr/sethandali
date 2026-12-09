---
name: pr
description: >-
  Create or update a pull request for the current branch. Trigger when the user
  asks to create/open/make a PR, or to edit/update/rewrite/fix the PR
  description, body, summary, or title — including bare phrasings like "update
  pr" or "update the PR" with no other object — for both new PRs and existing
  ones. Also trigger when the ask is to re-host, recreate, or duplicate an
  existing PR under this repo. Note this runs `/simplify` (when the diff has
  code), a site build and a merge from the base before writing the body —
  skipped when the ask is only to reword the description — and pushes the
  result. For diffs that change how pages look, follows
  `references/screenshots.md`, which captures before/after desktop+mobile shots
  with Playwright and posts them as a `## Screenshots` PR comment.
---

# Pull request workflow

Five sections, run in this order:

1. **Orient** — commit the current work, then the base branch
2. **Prepare the branch** — merge, cleanup, build. Skipped for a description-only ask
3. **Publish** — read the final diff, write the body, push, create or update
4. **Screenshots** — diffs that change how pages look only
5. **What this run taught you** — always last, whatever else ran

**Shell state does not persist between commands.** Each command below runs in its own shell, so a `BASE=main` in one is gone by the next. Substitute the real values into every command — write `origin/main`, not `origin/$BASE` — and carry the base branch and PR number in your head, not in the environment. Every `origin/main` below means "the base branch from **Orient**".

**Never change branch** — no `git checkout <branch>` or `git switch`. Anything that needs another branch's files reads them with `git show <ref>:<path>` or builds them in a separate `git worktree`, as `references/screenshots.md` does.

## Orient

### Check the working tree

**Commit the current work before anything else runs.** Everything below diffs `origin/main...HEAD`, which only sees committed work, and the merge in **Prepare the branch** needs a clean tree. Uncommitted work is silently skipped by the cleanup and the body, so the PR describes the wrong diff.

`git status` (no `-uall`):

- Uncommitted changes from this session's work: commit them now, before the merge or `/simplify`.
- Uncommitted changes you didn't make: stop and ask. Don't sweep someone else's work into a commit.

**Handing this skill to a subagent? Commit first.** To a subagent, every uncommitted change looks like someone else's work, so it stops and asks. Commit the session's changes before spawning it, and say in the brief that the tree is clean.

**On `main`, stop.** Don't create a branch — ask the user to switch to one, naming the branch you'd suggest.

### Determine the base branch

The base is the branch the PR goes off of — `main` by default. The head is always the current branch (`HEAD`), so the branch that sets the base is a *different* one the user points at: "a PR off of `redesign`", "stacked on `<branch>`", or a `--base <branch>` argument. Naming the branch you're already on only identifies the head — the base stays `main`. If it's genuinely unclear whether a named branch is meant as the base, ask rather than guess.

When updating an **existing** PR, leave its base untouched — run `gh pr edit` without `--base`. Only retarget when the user explicitly asks.

## Prepare the branch

**Skipped in full when the ask is only to reword an existing PR's description** — fixing the wording shouldn't rewrite code. Everything else (creating a PR, "get this ready", an update after new commits) runs it.

### Update from the base

Follow the `merge-conflicts` skill: `git fetch origin` then `git merge --no-edit origin/main`, merge (never rebase), keep the merge commit to just the merge.

### Simplify and build

`references/pre-push-cleanup.md` has this in full: `/simplify` when the diff has code in it, then `npm test`, which builds the site. Commit everything it produces.

## Publish

### Gather branch state

Run in parallel:

- `git diff origin/main...HEAD --stat`
- `git diff origin/main...HEAD --name-only`
- `git log origin/main..HEAD --oneline`
- `gh pr view --json number,url,title,state`

If you skipped **Prepare the branch**, `git fetch origin` first. If the branch has no commits ahead of `origin/main`, stop and tell the user.

**The log has to show merge commits** — the merge **Prepare the branch** just made among them. Plain `git log` does. `rtk git log` doesn't, so if the merge you just made is missing, rtk's hook rewrote the command — re-run it as `rtk proxy git log`.

`gh pr view` exits non-zero with "no pull requests found" when the branch has none — that's the answer to the create-or-update question below, not a broken command.

`gh pr view` returns MERGED and CLOSED PRs too. **Only a PR whose `state` is `OPEN` counts as existing** — for a merged or closed one, create a new PR rather than editing it. Note the number; the push and **Screenshots** both need it.

### Classify the diff

The diff is visual if a changed path renders into a page a reviewer could look at:

- `layouts/**`
- `assets/css/**`, `assets/js/**`
- `content/*.md` (the pages)
- `hugo.toml` keys that render (`title`, `permalinks`, `markup`)
- `content/posts/**` — visual only when the user is asking about how the post looks
- A CDN `<script>`/`<link>` version bump in a layout — it can change rendering even though the markup barely moves

Not visual: `.github/**`, `.claude/**`, `test/**`, README. A dependency upgrade that *could* change output (Hugo, Tailwind, Stimulus) counts as visual — the screenshots are how you show it didn't.

Markup a reviewer can't see is also excluded — a `meta` tag, an `aria-` attribute, a comment. Ask what the shot would *show*, not whether a template changed.

Record this as visual true/false — it's what **Screenshots** gates on.

### Write the summary body

Write the body to a file under the repo's `tmp/` (gitignored). Read the last few merged PRs first — `gh pr list --state merged --limit 5 --json title,body` — they're the tone to match. The house shape is a short intro paragraph saying what was broken or what this is, then 2–4 bullets each opening with a bolded clause. Title under ~70 chars.

Rules:

- **Bias hard toward brevity.** Default to a one-line intro plus 2–3 bullets. A bullet that fits on one line beats one that wraps three times.
- **Cut anything visible in the diff.** Keep only what it doesn't make obvious: what the PR changes for a visitor or an editor, and any non-obvious decision a reviewer would otherwise reverse-engineer.
- **Describe the end state, not the journey.** No "first pass" / "second pass", no "originally we tried X then switched to Y". When updating an existing body, rewrite it to describe the current diff — don't append a changelog.
- **Say what has to happen after merge.** A change to the Pages settings, anything the deploy doesn't do by itself — that leads the body.
- **No "Test plan" section unless the user asks.**
- **No Claude Code attribution footer**, here or in any comment this workflow posts. It should read like the human author wrote it.
- **Link the issue when there is one.** `Closes #12` on its own line. Don't invent a number.

### Push and create or update the PR

```bash
git push -u origin HEAD
```

If the push is rejected as non-fast-forward, go back to **Prepare the branch**.

- **Open PR found above**: `gh pr edit <number> --title "..." --body-file <tmp-body-file>`. Refresh the title to match the current diff unless the user gave it a deliberate custom title — if unsure, keep the title and update only the body.

  **Read the current body before you replace it.** A human may have edited it since your last run. Anything you can't account for as your own writing gets carried into the new body, or asked about.
- **Otherwise**: `gh pr create --draft --base main --title "..." --body-file <tmp-body-file>`. Draft by default; only skip `--draft` if the user asks for ready-for-review.

Always pass the body via `--body-file`, not inline `--body`, to preserve formatting.

### Check the build

`.github/workflows/pages.yml` builds the site on every PR. `gh pr checks <number> --watch` after the push; a red build is the PR's to fix, not the user's.

"No checks reported" straight after a push usually means the run hasn't been queued yet: wait about 30 seconds and watch again. If it persists, the PR probably the PR conflicts with its base (`gh pr view <number> --json mergeable` says `CONFLICTING`): GitHub doesn't run `pull_request` workflows then. The base moved after **Update from the base**; go back to it, then push again.

### What goes in a comment

This workflow posts **one kind of comment — the `## Screenshots` one — and at most one per PR**, edited in place on later runs. Everything else goes in the body when a reviewer needs it, and in your reply to the user otherwise.

## Screenshots

**A diff that isn't visual** (per the classifier above) skips the section outright — **unless a `## Screenshots` comment already exists** and a commit since then changes what it shows: recapture only those pages.

Otherwise read `references/screenshots.md` and follow it. Screenshot tooling never blocks the PR — if it fails, report the failure and carry on to **What this run taught you**.

## What this run taught you

Last, before reporting the PR URL. Look back over the whole run and ask whether this repo's instructions should change:

- **Did any skill mislead you?** A command that failed, a path or version that had moved — fix it in that skill. This skill included.
- **Did you work around something undocumented?** If the next run would hit the same wall, the fix belongs in the skill, not in your memory.

Most runs turn up nothing — say so and stop. Before editing, check the skill didn't already say it (a rule you skipped needs rewording or moving, not a second rule), and that the guidance fires often enough to pay for itself. Then commit the edit onto the branch and push.

Then return the PR URL.
