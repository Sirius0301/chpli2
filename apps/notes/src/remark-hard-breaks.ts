/**
 * Local equivalent of `remark-breaks`: turn soft line breaks inside Markdown
 * text into hard breaks so the preview/reading surface matches the line layout
 * the user typed. Code blocks and inline code are untouched because they are
 * not represented as text nodes.
 */

interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
}

function splitText(value: string): MarkdownNode[] {
  const parts = value.split(/\r?\n|\r/);
  if (parts.length === 1) return [{ type: 'text', value }];
  const children: MarkdownNode[] = [];
  parts.forEach((part, index) => {
    if (index > 0) children.push({ type: 'break' });
    if (part) children.push({ type: 'text', value: part });
  });
  return children;
}

function walk(node: MarkdownNode): void {
  if (!node.children) return;
  const next: MarkdownNode[] = [];
  for (const child of node.children) {
    if (child.type === 'text' && child.value) {
      next.push(...splitText(child.value));
    } else {
      walk(child);
      next.push(child);
    }
  }
  node.children = next;
}

export default function remarkHardBreaks() {
  return (tree: unknown) => {
    walk(tree as MarkdownNode);
  };
}
