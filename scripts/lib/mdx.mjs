// Write generated MDX. The interactive components wrap ordinary Markdown, so a page still reads well
// without JavaScript and in its Markdown copy for agents.

/** Text from a component repo, safe inside MDX: code spans are kept, everything else is escaped. */
export const text = (s) => String(s ?? '').replace(/\s+/g, ' ').split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part : part.replace(/[\\{}<>]/g, '\\$&'))).join('').trim();
// Exactly one backslash before each pipe, also when the text already had some: a cell can never end early.
const cell = (s) => String(s ?? '').replace(/\\*\|/g, '\\|').replace(/\n/g, ' ');
export const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
const attr = (v) => (typeof v === 'string' ? JSON.stringify(v).replace(/^"|"$/g, '').replace(/\\"/g, '&quot;').replace(/^(.*)$/, '"$1"') : `{${JSON.stringify(v)}}`);
/** <Name a="b" c={[...]}> with Markdown children. */
export const wrap = (name, props, children) => `<${name}${Object.entries(props).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => ` ${k}=${attr(v)}`).join('')}>\n\n${children}\n\n</${name}>`;
export const cards = (items) => wrap('CardList', {}, items.map((i) => `- [${text(i.title)}](${i.to})${i.meta ? ` \`${i.meta}\`` : ''}${i.text ? ` ${text(i.text)}` : ''}`).join('\n'));
/** Counts of each value in a column, in first-seen order: the choices of a filter. */
export const counts = (values) => [...values.reduce((m, v) => m.set(v, (m.get(v) ?? 0) + 1), new Map())];
