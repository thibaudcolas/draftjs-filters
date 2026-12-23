import { beforeAll, afterAll } from "vite-plus/test"
import { createServer } from "vite-plus"

let server
beforeAll(async () => {
  const legacy = process.env.DRAFTJS_VERSION === "0.10"
  server = await createServer({
    base: "/",
    publicDir: false,
    resolve: { alias: legacy ? { "draft-js": "draft-js-10" } : {} },
    server: { host: "127.0.0.1", port: 0, hmr: false },
    optimizeDeps: { entries: ["tests/index.html"] },
  })
  await server.listen()
  globalThis.fixtureURL =
    server.resolvedUrls.local[0] + "tests/index.html?editor="
})
afterAll(() => server?.close())
