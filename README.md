# Seth and Ali

Site content is managed by [tina.io](https://tina.io/)

---

### Local development

Ruby and Node versions are in `.tool-versions` (kept in step with [Bike Index](https://github.com/bikeindex/bike_index)). With [mise](https://mise.jdx.dev/):

```sh
mise install
bundle install
yarn install
```

Run with `./start.sh`

Access the CMS at [localhost:4000/admin/index.html](http://localhost:4000/admin/index.html)

### Deploying

Pushes to `main` build and deploy to GitHub Pages through `.github/workflows/pages.yml`. It builds the Tina admin into `admin/`, which is not committed.

---

_Thanks to Sal from [wowthemes.net](https://www.wowthemes.net/donate) for the initial theme_
