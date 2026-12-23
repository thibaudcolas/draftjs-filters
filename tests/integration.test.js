import * as hegel from "@hegeldev/hegel"
import * as g from "@hegeldev/hegel/generators"
import { it, expect, beforeAll, afterAll } from "vite-plus/test"
import puppeteer from "puppeteer"
let browser
beforeAll(async () => {
  browser = await puppeteer.launch()
})
afterAll(async () => {
  await browser?.close()
})
async function openFixture(name) {
  const page = await browser.newPage()
  await page.goto(globalThis.fixtureURL + name)
  await page.waitForSelector("[contenteditable=true]")
  const version = await page.evaluate(
    () => document.documentElement.dataset.draftVersion,
  )
  expect(version).toBe(
    process.env.DRAFTJS_VERSION === "0.10" ? "0.10.5" : "0.11.7",
  )
  return page
}

it.each([
  ["filtered", "unstyled", ["BOLD"]],
  ["extended", "header-four", ["BOLD", "UNDERLINE"]],
  ["unfiltered", "header-four", ["BOLD", "UNDERLINE"]],
])("pastes rich HTML in %s mode", async (name, type, styles) => {
  const page = await openFixture(name)
  try {
    await page.focus("[contenteditable=true]")
    await page.evaluate(() => {
      const data = new DataTransfer()
      data.setData("text/plain", "First\nHello")
      data.setData(
        "text/html",
        "<p>First</p><h4><strong><u>Hello</u></strong></h4>",
      )
      document.activeElement.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    await page.waitForFunction(
      () => document.querySelector("textarea").value.includes("Hello"),
      { timeout: 3000 },
    )
    const [first, block] = await page.$eval(
      "textarea",
      (el) => JSON.parse(el.value).blocks,
    )
    expect(first.text).toBe("First")
    expect(block.text).toBe("Hello")
    expect(block.type).toBe(type)
    expect(block.inlineStyleRanges.map((r) => r.style).sort()).toEqual(styles)
  } finally {
    await page.close()
  }
})

it("single-line paste joins generated paragraphs, keeps allowed styles and ignores Enter", () =>
  hegel.testAsync(
    async (tc) => {
      const parts = tc.draw(
        g.arrays(g.sampledFrom(["abc", "xyz", "123", "🍸", "é", "字"]), {
          minSize: 2,
          maxSize: 6,
        }),
      )
      const page = await openFixture("single-line")
      try {
        await page.focus("[contenteditable=true]")
        await page.evaluate((lines) => {
          const clipboardData = new DataTransfer()
          clipboardData.setData("text/plain", lines.join("\n"))
          clipboardData.setData(
            "text/html",
            lines
              .map((t) => "<p><strong><u>" + t + "</u></strong></p>")
              .join(""),
          )
          document.activeElement.dispatchEvent(
            new ClipboardEvent("paste", {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
          )
        }, parts)
        await page.waitForFunction(
          () =>
            JSON.parse(document.querySelector("textarea").value).blocks[0].text
              .length > 0,
          { timeout: 3000 },
        )
        await page.keyboard.press("Enter")
        const blocks = await page.$eval(
          "textarea",
          (el) => JSON.parse(el.value).blocks,
        )
        const text = parts.join(" ")
        expect(blocks).toHaveLength(1)
        expect(blocks[0].text).toBe(text)
        expect(blocks[0].inlineStyleRanges).toEqual([
          { offset: 0, length: Array.from(text).length, style: "BOLD" },
        ])
      } finally {
        await page.close()
      }
    },
    { testCases: 8, suppressHealthCheck: [hegel.HealthCheck.TooSlow] },
  ))
