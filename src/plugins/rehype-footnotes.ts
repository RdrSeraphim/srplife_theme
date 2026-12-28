import { visit } from 'unist-util-visit';

export function rehypeSrplifeFootnotes() {
	return (tree: any) => {
		let refCounter = 0;

		visit(tree, 'element', (node: any, _index: number | undefined, parent: any) => {
			if (!node.properties) return;

			if (node.tagName === 'a' && node.properties.dataFootnoteRef !== undefined) {
				const existingClass = Array.isArray(node.properties.className)
					? node.properties.className
					: typeof node.properties.className === 'string'
						? node.properties.className.split(/\s+/)
						: [];
				if (!existingClass.includes('footnote-ref')) {
					node.properties.className = [...existingClass, 'footnote-ref'];
				}
				// Ensure parent <sup> has a stable id for sidenotes.ts anchor positioning
				if (parent && parent.tagName === 'sup' && !parent.properties?.id) {
					refCounter += 1;
					const linkId =
						typeof node.properties.id === 'string' && node.properties.id
							? node.properties.id
							: `fnref-${refCounter}`;
					parent.properties = {
						...parent.properties,
						id: `sup-${linkId}`,
					};
				}
			}

			if (node.tagName === 'a' && node.properties.dataFootnoteBackref !== undefined) {
				const existingClass = Array.isArray(node.properties.className)
					? node.properties.className
					: typeof node.properties.className === 'string'
						? node.properties.className.split(/\s+/)
						: [];
				if (!existingClass.includes('footnote-backref')) {
					node.properties.className = [...existingClass, 'footnote-backref'];
				}
				// Ensure non-emoji text presentation matching Hugo/Goldmark
				node.children = [{ type: 'text', value: '\u21a9\ufe0e' }];
			}

			// Normalize remark-gfm <section data-footnotes> to Hugo/Goldmark <div class="footnotes"><hr><ol>...</ol></div>
			if (node.tagName === 'section' && node.properties.dataFootnotes !== undefined) {
				node.tagName = 'div';
				node.properties = {
					className: ['footnotes'],
					role: 'doc-endnotes',
					ariaLabel: 'Footnotes',
				};

				const children: any[] = Array.isArray(node.children) ? node.children : [];
				const hrNode = { type: 'element', tagName: 'hr', properties: {}, children: [] };
				const labelIdx = children.findIndex(
					(c) => c?.type === 'element' && c.tagName === 'h2' && c.properties?.id === 'footnote-label',
				);

				if (labelIdx !== -1) {
					children[labelIdx] = hrNode;
				} else if (!children.some((c) => c?.type === 'element' && c.tagName === 'hr')) {
					children.unshift(hrNode);
				}
				node.children = children;
			}
		});
	};
}
