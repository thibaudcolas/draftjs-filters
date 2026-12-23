import { it, expect } from "vite-plus/test"
import * as hegel from "@hegeldev/hegel"
import * as g from "@hegeldev/hegel/generators"
import {
  ContentState,
  EditorState,
  RichUtils,
  convertFromRaw,
  convertToRaw,
  type RawDraftContentBlock,
} from "draft-js"
import {
  filterEditorState,
  replaceTextBySpaces,
  condenseBlocks,
  applyContentWithSelection,
  cloneEntities,
  removeInvalidDepthBlocks,
} from "./lib"

function property(name: string, fn: (tc: hegel.TestCase) => void) {
  it(name, { timeout: 20_000 }, () => hegel.test(fn, { testCases: 100 }))
}
const word = g
  .arrays(g.sampledFrom(["x", "中", "é", "e\u0301", "أ", "🍸", "👩‍💻"]), {
    minSize: 1,
    maxSize: 8,
  })
  .map((parts) => parts.join(""))
const depth = g.integers({ minValue: 0, maxValue: 8 })
const styles = ["BOLD", "ITALIC", "CODE", "UNDERLINE"] as const
const block = (text: string, key = "first"): RawDraftContentBlock => ({
  text,
  key,
  type: "unstyled",
  depth: 0,
  data: {},
  inlineStyleRanges: [],
  entityRanges: [],
})
const base = {
  blocks: [],
  styles: [],
  entities: [],
  maxNesting: 0,
  whitespacedCharacters: [],
}
const raw = (state: EditorState) => convertToRaw(state.getCurrentContent())

property(
  "mixed pasted blocks respect independent block, depth and style policies",
  (tc) => {
    const types = [
      "ordered-list-item",
      "unordered-list-item",
      "header-three",
      "blockquote",
    ]
    const items = tc.draw(
      g.arrays(
        g.record({
          text: word,
          type: g.sampledFrom(types),
          level: depth,
          style: g.sampledFrom(styles),
        }),
        { minSize: 1, maxSize: 8 },
      ),
    )
    const options = {
      ...base,
      blocks: tc.draw(g.subsequences(types)),
      styles: tc.draw(g.subsequences([...styles])),
      maxNesting: tc.draw(depth),
    }
    const blocks = items.map(({ text, type, level, style }, i) => ({
      ...block(text, "b" + i),
      type,
      depth: type.endsWith("list-item") ? level : 0,
      inlineStyleRanges: [
        { offset: 0, length: Array.from(text).length, style },
      ],
    }))
    const state = EditorState.createWithContent(
      convertFromRaw({ blocks, entityMap: {} }),
    )
    const before = raw(state)
    const result = filterEditorState(options, state)
    expect(raw(result).blocks).toEqual(
      blocks.map((b) => ({
        ...b,
        type: options.blocks.includes(b.type) ? b.type : "unstyled",
        depth: options.blocks.includes(b.type)
          ? Math.min(b.depth, options.maxNesting)
          : 0,
        inlineStyleRanges: b.inlineStyleRanges.filter((r) =>
          options.styles.includes(r.style),
        ),
      })),
    )
    expect(raw(state)).toEqual(before)
    expect(raw(filterEditorState(options, result))).toEqual(raw(result))
  },
)

property(
  "overlapping styles are intersected per character without moving UTF-16 offsets",
  (tc) => {
    const [left, mid, right] = [tc.draw(word), tc.draw(word), tc.draw(word)]
    let state = EditorState.createWithContent(
      ContentState.createFromText(left + mid + right),
    )
    for (const [style, a, b] of [
      ["BOLD", 0, left.length + mid.length],
      ["ITALIC", left.length, (left + mid + right).length],
    ] as const) {
      state = RichUtils.toggleInlineStyle(
        EditorState.forceSelection(
          state,
          state.getSelection().merge({ anchorOffset: a, focusOffset: b }),
        ),
        style,
      )
    }
    const allowed = tc.draw(g.subsequences(["BOLD", "ITALIC"]))
    const result = filterEditorState({ ...base, styles: allowed }, state)
    const first = result.getCurrentContent().getFirstBlock()
    for (let i = 0; i < first.getLength(); i++) {
      expect(first.getInlineStyleAt(i).toArray().sort()).toEqual(
        allowed
          .filter((s) =>
            s === "BOLD" ? i < left.length + mid.length : i >= left.length,
          )
          .sort(),
      )
    }
    expect(result.getSelection().equals(state.getSelection())).toBe(true)
  },
)

property(
  "Word and Docs prefixes are stripped before depth limiting without dropping styled text",
  (tc) => {
    const { prefix, type, level } = tc.draw(
      g.sampledFrom([
        { prefix: "📷 ", type: "unordered-list-item", level: 0 },
        { prefix: "◦", type: "unordered-list-item", level: 1 },
        { prefix: "§ ", type: "unordered-list-item", level: 2 },
        { prefix: "1. ", type: "ordered-list-item", level: 0 },
        { prefix: "a. ", type: "ordered-list-item", level: 1 },
        { prefix: "iv. ", type: "ordered-list-item", level: 2 },
      ]),
    )
    const text = tc.draw(word),
      maxNesting = tc.draw(depth)
    const b = block(prefix + text)
    b.inlineStyleRanges = [
      {
        style: "BOLD",
        offset: Array.from(prefix).length,
        length: Array.from(text).length,
      },
    ]
    const input = EditorState.createWithContent(
      convertFromRaw({ blocks: [b], entityMap: {} }),
    )
    const result = filterEditorState(
      { ...base, blocks: [type], styles: ["BOLD"], maxNesting },
      input,
    )
    expect(raw(result).blocks[0]).toMatchObject({
      type,
      text,
      depth: Math.min(level, maxNesting),
      inlineStyleRanges: [
        { style: "BOLD", offset: 0, length: Array.from(text).length },
      ],
    })
  },
)

property(
  "whitespace replacement keeps metadata aligned for astral characters and tabs",
  (tc) => {
    const pieces = tc.draw(
      g.arrays(g.sampledFrom(["📷", "\t", "a", "🍸", "ז"]), {
        minSize: 1,
        maxSize: 20,
      }),
    )
    const text = pieces.join("")
    const b = block(text)
    b.inlineStyleRanges = [{ offset: 0, length: pieces.length, style: "BOLD" }]
    const original = convertFromRaw({ blocks: [b], entityMap: {} })
    const result = replaceTextBySpaces(["📷", "\t"], original).getFirstBlock()
    expect(result.getText()).toBe(
      pieces.map((x) => (x === "📷" ? "  " : x === "\t" ? " " : x)).join(""),
    )
    expect(result.getCharacterList()).toBe(
      original.getFirstBlock().getCharacterList(),
    )
    expect(result.getCharacterList().size).toBe(text.length)
  },
)

property(
  "link rules enforce URL and field presence before projecting metadata",
  (tc) => {
    const valid = tc.draw(g.booleans()),
      required = tc.draw(g.booleans()),
      forbidden = tc.draw(g.booleans())
    const text = tc.draw(word),
      url = (valid ? "https://" : "ftp://") + "example.org/" + text
    const data = {
      url,
      extra: text,
      ...(required ? { title: "" } : {}),
      ...(forbidden ? { private: false } : {}),
    }
    const b = block(text)
    b.entityRanges = [{ offset: 0, length: Array.from(text).length, key: 0 }]
    const input = EditorState.createWithContent(
      convertFromRaw({
        blocks: [b],
        entityMap: { 0: { type: "LINK", mutability: "MUTABLE", data } },
      }),
    )
    const result = raw(
      filterEditorState(
        {
          ...base,
          entities: [
            {
              type: "LINK",
              attributes: ["url", "missing"],
              allowlist: { url: "^https://", title: true, private: false },
            },
          ],
        },
        input,
      ),
    )
    expect(result.blocks[0].text).toBe(text)
    const keep = valid && required && !forbidden
    expect(result.blocks[0].entityRanges).toEqual(keep ? b.entityRanges : [])
    expect(Object.values(result.entityMap).map((e) => e.data)).toEqual(
      keep ? [{ url }] : [],
    )
  },
)

property(
  "repeated link ranges across blocks receive independent keys but equal data",
  (tc) => {
    const parts = tc.draw(g.arrays(word, { minSize: 2, maxSize: 8 }))
    const blocks = parts.map((text, i) => ({
      ...block(text + "!", "b" + i),
      entityRanges: [{ offset: 0, length: Array.from(text).length, key: 0 }],
    }))
    const original = convertFromRaw({
      blocks,
      entityMap: {
        0: { type: "LINK", mutability: "MUTABLE", data: { url: parts[0] } },
      },
    })
    const result = cloneEntities(original)
    expect(convertToRaw(result).blocks.map((b) => b.entityRanges)).toEqual(
      blocks.map((b, key) => [{ ...b.entityRanges[0], key }]),
    )
    const keys = result.getBlocksAsArray().map((b) => b.getEntityAt(0))
    expect(new Set(keys).size).toBe(parts.length)
    for (const key of keys)
      expect(result.getEntity(key).getData()).toEqual({ url: parts[0] })
  },
)

property(
  "image placeholders become single unstyled atomic characters or disappear cleanly",
  (tc) => {
    const text = tc.draw(g.sampledFrom([" ", "📷", "📷 "]))
    const keep = tc.draw(g.booleans()),
      src = tc.draw(word)
    const b = block(text)
    b.entityRanges = [{ offset: 0, length: Array.from(text).length, key: 0 }]
    b.inlineStyleRanges = [
      { offset: 0, length: Array.from(text).length, style: "BOLD" },
    ]
    const state = EditorState.createWithContent(
      convertFromRaw({
        blocks: [b],
        entityMap: {
          0: { type: "IMAGE", mutability: "IMMUTABLE", data: { src } },
        },
      }),
    )
    const result = filterEditorState(
      { ...base, styles: ["BOLD"], entities: keep ? [{ type: "IMAGE" }] : [] },
      state,
    )
    expect(raw(result).blocks).toMatchObject([
      {
        type: keep ? "atomic" : "unstyled",
        text: keep ? " " : "",
        inlineStyleRanges: [],
        entityRanges: keep ? [{ offset: 0, length: 1, key: 0 }] : [],
      },
    ])
    expect(result.getSelection().getAnchorKey()).toBe(
      result.getCurrentContent().getFirstBlock().getKey(),
    )
  },
)

property(
  "a deleted paste caret moves to the end of the last surviving predecessor",
  (tc) => {
    const text = tc.draw(word)
    const invalid = tc
      .draw(g.arrays(word, { minSize: 1, maxSize: 6 }))
      .map((v, i) => ({ ...block(v, "bad" + i), depth: i + 1 }))
    const content = convertFromRaw({
      blocks: [block(text), ...invalid, block(tc.draw(word), "last")],
      entityMap: {},
    })
    const state = EditorState.createWithContent(content)
    const key = invalid[invalid.length - 1].key
    const selected = EditorState.forceSelection(
      state,
      state.getSelection().merge({ anchorKey: key, focusKey: key }),
    )
    const result = applyContentWithSelection(
      selected,
      content,
      removeInvalidDepthBlocks(content),
    )
    expect(result.getSelection().getAnchorKey()).toBe("first")
    expect(result.getSelection().getFocusOffset()).toBe(text.length)
    expect(result.getSelection().isCollapsed()).toBe(true)
    expect(applyContentWithSelection(state, content, content)).toBe(state)
  },
)

property(
  "single-line paste preserves text order, styles and the insertion point before the suffix",
  (tc) => {
    const prefix = tc.draw(word),
      suffix = tc.draw(word)
    const parts = tc.draw(g.arrays(word, { minSize: 2, maxSize: 6 }))
    const original = EditorState.createWithContent(
      ContentState.createFromText(prefix + suffix),
    )
    const before = EditorState.forceSelection(
      original,
      original
        .getSelection()
        .merge({ anchorOffset: prefix.length, focusOffset: prefix.length }),
    )
    const text = prefix + parts.join("\n") + suffix
    const rows = text.split("\n").map((line, i) => {
      const row = block(line, "p" + i)
      row.inlineStyleRanges = [
        {
          offset: 0,
          length: Array.from(line).length,
          style: i % 2 ? "BOLD" : "ITALIC",
        },
      ]
      return row
    })
    const pasted = EditorState.moveFocusToEnd(
      EditorState.createWithContent(
        convertFromRaw({ blocks: rows, entityMap: {} }),
      ),
    )
    const result = condenseBlocks(pasted, before)
    const first = result.getCurrentContent().getFirstBlock()
    expect(first.getText()).toBe(prefix + parts.join(" ") + suffix)
    // Separators inherit the following row's style.
    let offset = 0
    rows.forEach((row, i) => {
      const span = row.text.length + (i ? 1 : 0)
      for (let j = 0; j < span; j++)
        expect(first.getInlineStyleAt(offset + j).toArray()).toEqual([
          i % 2 ? "BOLD" : "ITALIC",
        ])
      offset += span
    })
    expect(first.getCharacterList().size).toBe(first.getLength())
    expect(result.getSelection().getFocusOffset()).toBe(
      first.getLength() - suffix.length,
    )
    expect(result.getSelection().getFocusKey()).toBe(first.getKey())
    expect(result.getUndoStack()).toBe(pasted.getUndoStack())
  },
)

property("blank lines keep character metadata aligned when condensed", (tc) => {
  const left = tc.draw(word)
  const right = tc.draw(word)
  const blanks = tc.draw(g.integers({ minValue: 1, maxValue: 4 }))
  const last = block(right, "last")
  last.inlineStyleRanges = [
    { offset: 0, length: Array.from(right).length, style: "BOLD" },
  ]
  const blocks = [
    block("", "leading"),
    block(left),
    ...Array.from({ length: blanks }, (_, i) => block("", "empty" + i)),
    last,
    block("", "trailing"),
  ]
  const state = EditorState.moveFocusToEnd(
    EditorState.createWithContent(convertFromRaw({ blocks, entityMap: {} })),
  )
  const result = condenseBlocks(state, EditorState.createEmpty())
  const row = result.getCurrentContent().getFirstBlock()
  expect(row.getText()).toBe(left + " ".repeat(blanks + 1) + right + " ")
  expect(row.getCharacterList().size).toBe(row.getLength())
  expect(
    convertToRaw(result.getCurrentContent()).blocks[0].inlineStyleRanges,
  ).toEqual([
    {
      offset: Array.from(left).length + blanks,
      length: Array.from(right).length + 1,
      style: "BOLD",
    },
  ])
})
