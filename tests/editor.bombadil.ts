import { always, eventually } from "@antithesishq/bombadil"
import {
  actions,
  extract,
  registerCustomAction,
  weighted,
} from "@antithesishq/bombadil/browser"
import { clicks } from "@antithesishq/bombadil/browser/defaults/actions"
import type { RawDraftContentState } from "draft-js"
export {
  noUncaughtExceptions,
  noUnhandledPromiseRejections,
} from "@antithesishq/bombadil/browser/defaults/properties"

// Read the demo's own serialization. This catches errors even when the DOM still looks right.
const editors = extract(({ document }) =>
  Array.from(document.querySelectorAll(".FilterableEditor"), (root) => {
    const box = root.querySelector(".public-DraftEditor-content")
    return {
      active: box === document.activeElement,
      editable: box?.getAttribute("contenteditable") === "true",
      present: !!box,
      value: root.querySelector("textarea")?.value ?? "null",
      blocks: root.querySelectorAll("[data-block=true]").length,
    }
  }),
)
const documents = () =>
  editors.current.map(
    (item) => JSON.parse(item.value) as RawDraftContentState | null,
  )
export const loads = eventually(() => editors.current.length === 1).within(
  5,
  "seconds",
)
export const editorsStayUsable = always(() =>
  editors.current.every((e) => e.present && e.blocks > 0),
)
export const distinctBlockKeys = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      (raw.blocks.length > 0 &&
        new Set(raw.blocks.map((b) => b.key)).size === raw.blocks.length),
  ),
)
export const validRanges = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      raw.blocks.every((b) =>
        [...b.entityRanges, ...b.inlineStyleRanges].every(
          (r) =>
            Number.isInteger(r.offset) &&
            Number.isInteger(r.length) &&
            r.offset >= 0 &&
            r.length > 0 &&
            r.offset + r.length <= Array.from(b.text).length,
        ),
      ),
  ),
)
export const linkedEntities = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      raw.blocks.every(
        (b) =>
          b.entityRanges.every((r) =>
            Object.prototype.hasOwnProperty.call(raw.entityMap, r.key),
          ) &&
          (b.type !== "atomic" || b.entityRanges.length === 1),
      ),
  ),
)
const focus = registerCustomAction(
  "focusEditor",
  async (document, _window, index: number) => {
    document
      .querySelectorAll<HTMLElement>(".public-DraftEditor-content")
      [index]?.focus()
  },
)
const edits = actions(() =>
  editors.current.flatMap((e, index) =>
    e.editable
      ? e.active
        ? [{ TypeText: { text: { Regexp: "(Hello|字|🍸|é|abc |123|א)" } } }]
        : [focus(index)]
      : [],
  ),
)
const keys = actions(() => [
  ...[8, 9, 13, 37, 39, 46].map((code) => ({ PressKey: { code } })),
  ...[9, 13, 37, 39].map((code) => ({ PressKey: { code, shift: true } })),
  ...[66, 73, 90, 89].map((code) => ({ PressKey: { code, ctrl: true } })),
])
export const allowedStyles = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      raw.blocks.every((b) =>
        b.inlineStyleRanges.every((r) => ["BOLD", "ITALIC"].includes(r.style)),
      ),
  ),
)
export const allowedBlocks = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      raw.blocks.every(
        (b) =>
          [
            "unstyled",
            "header-one",
            "header-two",
            "header-three",
            "unordered-list-item",
            "atomic",
          ].includes(b.type) &&
          b.depth >= 0 &&
          b.depth <= 1,
      ),
  ),
)
export const projectedAttributes = always(() =>
  documents().every(
    (raw) =>
      !raw ||
      Object.values(raw.entityMap).every((entity) => {
        const allowed =
          entity.type === "LINK"
            ? "url"
            : entity.type === "IMAGE"
              ? "src"
              : null
        return (
          allowed !== null &&
          Object.keys(entity.data).every((name) => name === allowed)
        )
      }),
  ),
)
const paste = registerCustomAction(
  "pasteHtml",
  async (document, _window, html: string) => {
    const box = document.querySelector<HTMLElement>("[contenteditable=true]")
    if (!box) return
    box.focus()
    const data = new DataTransfer()
    data.setData("text/html", html)
    data.setData("text/plain", "pasted")
    box.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    )
  },
)
const pastes = actions(() => [
  paste("<p>Start</p><h5><u>Heading</u></h5>"),
  paste("<p><strong>Hello <em>world</em></strong></p>"),
  paste(
    "<ul><li>first<ul><li>second<ul><li>third</li></ul></li></ul></li></ul>",
  ),
  paste('<a href="https://example.org" title="discard">Link</a>'),
  paste("<p>1. first</p><p>• second</p><p>📷 third</p>"),
])
export const interact = weighted([
  [5, edits],
  [5, keys],
  [3, clicks],
  [4, pastes],
  [1, "Wait"],
])
