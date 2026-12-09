import { Controller } from "@hotwired/stimulus"

// The fixed navbar: slides out of view while scrolling down and back on scrolling up,
// and opens and closes the menu on small screens
export default class extends Controller {
  static targets = ["menu", "toggle"]

  connect() {
    this.lastScrollTop = 0
    // The threshold for hiding is the navbar's height when the page loads, before the menu opens
    this.navbarHeight = this.element.offsetHeight
    this.scrolled = false
    this.interval = setInterval(() => this.checkScroll(), 250)
  }

  disconnect() {
    clearInterval(this.interval)
  }

  scroll() {
    this.scrolled = true
  }

  checkScroll() {
    if (!this.scrolled) return
    this.scrolled = false

    const scrollTop = window.scrollY
    if (Math.abs(this.lastScrollTop - scrollTop) <= 5) return

    if (scrollTop > this.lastScrollTop && scrollTop > this.navbarHeight) {
      this.element.style.top = `-${this.element.offsetHeight}px`
    } else if (scrollTop + window.innerHeight < document.documentElement.scrollHeight) {
      this.element.style.top = "0px"
    }
    this.lastScrollTop = scrollTop
  }

  toggle() {
    const opening = this.menuTarget.classList.contains("hidden")
    this.toggleTarget.setAttribute("aria-expanded", opening)

    // Animate the height between 0 and the menu's full height
    const menu = this.menuTarget
    menu.classList.remove("hidden")
    const fullHeight = `${menu.scrollHeight}px`
    menu.style.overflow = "hidden"
    menu.style.height = opening ? "0px" : fullHeight
    menu.offsetHeight // apply the starting height before transitioning
    menu.style.transition = "height 0.35s ease"
    menu.style.height = opening ? fullHeight : "0px"
    const finish = (event) => {
      if (event.target !== menu) return // a transition on a link inside the menu
      menu.removeEventListener("transitionend", finish)
      menu.removeAttribute("style")
      menu.classList.toggle("hidden", !opening)
    }
    menu.addEventListener("transitionend", finish)
  }
}
