// The one check for what may become a link: web pages only, so that a saved "javascript:" or "data:" address
// stays text.
export const isWebLink = (value: string | null | undefined) =>
  /^https?:\/\//i.test(value || "");
