export default {
  extends: "@wagtail/stylelint-config-wagtail",
  rules: {
    // The demos use plain CSS, literal colours and Draft.js class names.
    "scss/media-feature-value-dollar-variable": null,
    "scss/selector-class-pattern": null,
    "scale-unlimited/declaration-strict-value": null,
  },
}
