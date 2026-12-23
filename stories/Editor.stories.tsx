import Editor from "../src/demo/components/FilterableEditor"
export default { title: "Editor", component: Editor }
export const Filtered = { render: () => <Editor filtered /> }
export const Extended = { render: () => <Editor extended filtered /> }
export const Unfiltered = { render: () => <Editor /> }
export const SingleLine = {
  render: () => <Editor filtered multiline={false} />,
}
