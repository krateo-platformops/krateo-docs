import assert from 'node:assert/strict';
import test from 'node:test';
import {toMarkdown} from './markdown.mjs';

const md = (src) => toMarkdown(src, {installerVersion: '1.2.3'});
const page = `---
title: T
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

Intro.

<Tabs groupId="exposure">
<TabItem value="lb" label="LoadBalancer (default)" default>

LB text.

</TabItem>
</Tabs>

<InstallerCommand values="v.yaml" />
`;

test('imports and frontmatter are dropped', () => assert.ok(md(page).startsWith('Intro.')));
test('a tab keeps its label', () => assert.match(md(page), /\*\*LoadBalancer \(default\)\*\*\n\nLB text\./));
test('the tab wrappers are dropped', () => assert.doesNotMatch(md(page), /<\/?Tab/));
test('the install command is written out', () => assert.match(md(page), /```bash\nhelm install installer \\\n[\s\S]*--version 1\.2\.3 \\\n[\s\S]*-f v\.yaml\n```/));
test('without values there is no -f', () => assert.doesNotMatch(md('<InstallerCommand />'), /-f /));
test('an import in a code block stays', () => assert.match(md('Text.\n\n```js\nimport x from "y";\n```'), /import x/));
