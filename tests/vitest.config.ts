import { defineConfig } from "vite-plus"
export default defineConfig({
  test: {
    include: ["tests/*.test.js"],
    setupFiles: ["tests/server.js"],
    testTimeout: 60000,
    hookTimeout: 30000,
  },
})
