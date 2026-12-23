import { beforeAll, afterAll } from "vite-plus/test"
import { once } from "node:events"
import { access } from "node:fs/promises"
import express from "express"
let server
beforeAll(async () => {
  await access("storybook-static/iframe.html")
  server = express()
    .use(express.static("storybook-static"))
    .listen(0, "127.0.0.1")
  await once(server, "listening")
  globalThis.storyURL =
    "http://127.0.0.1:" + server.address().port + "/iframe.html?id=editor--"
})
afterAll(() => server?.close())
