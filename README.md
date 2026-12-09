# Seth and Ali

A [Hugo](https://gohugo.io/) site, styled with [Tailwind](https://tailwindcss.com/), with a little [Stimulus](https://stimulus.hotwired.dev/) for the navbar.

---

### Local development

Node and Hugo versions are in `.tool-versions`. With [mise](https://mise.jdx.dev/):

```sh
mise install
npm install
npm run dev    # http://localhost:1313
```

### Writing a post

Add a file to `content/posts/` named `YYYY-MM-DD-the-url.md`; it's published at `/the-url/`. Copy the front matter from another post: `title`, `categories` and `image`, which goes in `static/assets/images/`.

### Layout

- `content/`: the posts and pages
- `layouts/`: the templates
- `assets/css/main.css`: Tailwind, and the few styles post content needs
- `assets/js/`: the Stimulus controllers
- `test/`: tests

### Tests

```sh
npx playwright install chromium   # once
npm test
```

They build the site, check every URL and internal link, then load it in a browser to check the menu, the navbar and category links.

### Deploying

Pushes to `main` are tested, built and deployed to GitHub Pages through `.github/workflows/pages.yml`. Pull requests are tested.

---

_Thanks to Sal from [wowthemes.net](https://www.wowthemes.net/donate) for the initial theme_
