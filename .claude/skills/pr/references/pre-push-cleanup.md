# Pre-push cleanup

The cleanup half of SKILL.md's **Prepare the branch**, in full. Everything here runs against committed work and diffs `origin/main...HEAD` — substitute the base branch from **Orient**, since shell state doesn't carry between commands.

## Simplify

Invoke the `/simplify` command to review the changed code for reuse, simplification, and efficiency cleanups and apply them. It's quality-only, so it's safe to run unattended; if it reports nothing to clean up, move on.

**Skip it when the diff has no code in it** — a post, a Tina content edit, a skill or README change gives it nothing to review, and it fans out subagents to find that out. Layouts, includes, `assets/js/**`, `assets/css/**` and `.github/workflows/*.yml` (whose `run:` blocks are shell scripts) are code.

**Tell each review agent to read other commits with `git show <ref>:<path>`, never a checkout.** They share the working tree, and a checkout would also change the user's branch.

**Read `git diff` as soon as the agents return, before running anything.** An agent that stops mid-verification leaves its edit in the tree.

**On a second run against the same branch, scope it to the commits since the last one** — pass the range (`git diff <last-simplify-commit>..HEAD`) as its argument, or it resurfaces every finding already triaged.

## Build

The toolchain is in `.tool-versions` (mise). A production build of the site has to pass:

```bash
JEKYLL_ENV=production bundle exec jekyll build
```

A `Could not find <gem>` or a missing Node module after the merge means a lockfile moved: `bundle install` / `yarn install --frozen-lockfile`, then rebuild.

**When the diff touches `tina/` or `package.json`**, build the admin too:

```bash
yarn tinacms build --local --skip-cloud-checks
```

Its output in `admin/` is gitignored, so it leaves nothing to commit except, when the schema changed, `tina/tina-lock.json` — commit that, since Tina Cloud reindexes from it once it reaches `main`.

Warnings the branch introduced (a Liquid warning, a Sass deprecation) are the branch's to fix; ones already on `main` aren't.

Commit everything from this before **Publish**.
