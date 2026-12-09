import { Controller } from "@hotwired/stimulus"

// Arriving at a link like /categories.html#family: start at the top of the page
// and scroll smoothly down to the anchor (the html element has scroll-behavior: smooth)
export default class extends Controller {
  connect() {
    let target
    try {
      target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
    } catch {
      return // a malformed hash, like #%E0
    }
    if (!target) return

    window.scrollTo({ top: 0, behavior: "instant" })
    setTimeout(() => target.scrollIntoView(), 1)
  }
}
