import { Application } from "@hotwired/stimulus"
import NavbarController from "./controllers/navbar_controller"
import ScrollToHashController from "./controllers/scroll_to_hash_controller"

const application = Application.start()
application.register("navbar", NavbarController)
application.register("scroll-to-hash", ScrollToHashController)
