import type { StorybookConfig } from "@storybook/react-vite"
export default {
  framework: "@storybook/react-vite",
  stories: ["../stories/*.stories.tsx"],
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
  async viteFinal(config) {
    const { mergeConfig } = await import("vite-plus")
    if (process.env.DRAFTJS_VERSION === "0.10") {
      config = mergeConfig(config, {
        resolve: { alias: { "draft-js": "draft-js-10" } },
      })
    }
    config.base = "./"
    return config
  },
} satisfies StorybookConfig
