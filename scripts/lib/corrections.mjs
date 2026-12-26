/** Replace withdrawn sentences in a component page. Returns the text and the entries that no longer apply. */
export function correct(source, list) {
  const unused = [];
  let text = source;
  for (const c of list) {
    if (text.includes(c.from)) text = text.split(c.from).join(c.to);
    else unused.push(c);
  }
  return { text, unused };
}
