import ReactDOM from "react-dom"
import Editor from "../src/demo/components/FilterableEditor"
import pkg from "draft-js/package.json"
import "normalize.css"
import "../src/demo/utils/elements.css"
import "../src/demo/utils/typography.css"
import "../src/demo/utils/layout.css"
import "../src/demo/utils/objects.css"
import "draft-js/dist/Draft.css"
import "../src/demo/components/header.css"
import "../src/demo/components/page-nav.css"
import "../src/demo/utils/utilities.css"

document.documentElement.dataset.draftVersion = pkg.version

const mode = new URLSearchParams(location.search).get("editor")
const fixture = (
  <Editor
    filtered={mode !== "unfiltered"}
    extended={mode === "extended"}
    multiline={mode !== "single-line"}
  />
)
ReactDOM.render(fixture, document.getElementById("root"))
