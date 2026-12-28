import { visit } from 'unist-util-visit';

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

// Supports ==mark==, ++ins++, ^sup^, ~sub~ inside regular text nodes
const EXTRAS_RE = /(==([^=\n]+)==|\+\+([^+\n]+)\+\+|\^([^\^\s\n]+)\^|~([^~\s\n]+)~)/g;

export function remarkTextExtras() {
	return (tree: any) => {
		visit(tree, 'text', (node: any, index: number | undefined, parent: any) => {
			if (!parent || index === undefined) return;
			if (parent.type === 'code' || parent.type === 'inlineCode') return;

			const value: string = node.value;
			if (
				!value ||
				(!value.includes('==') &&
					!value.includes('++') &&
					!value.includes('^') &&
					!value.includes('~'))
			) {
				return;
			}

			const parts: any[] = [];
			let lastIndex = 0;
			let match: RegExpExecArray | null;
			EXTRAS_RE.lastIndex = 0;

			while ((match = EXTRAS_RE.exec(value)) !== null) {
				if (match.index > lastIndex) {
					parts.push({ type: 'text', value: value.slice(lastIndex, match.index) });
				}
				if (match[2] !== undefined) {
					parts.push({ type: 'html', value: `<mark>${escapeHtml(match[2])}</mark>` });
				} else if (match[3] !== undefined) {
					parts.push({ type: 'html', value: `<ins>${escapeHtml(match[3])}</ins>` });
				} else if (match[4] !== undefined) {
					parts.push({ type: 'html', value: `<sup>${escapeHtml(match[4])}</sup>` });
				} else if (match[5] !== undefined) {
					parts.push({ type: 'html', value: `<sub>${escapeHtml(match[5])}</sub>` });
				}
				lastIndex = EXTRAS_RE.lastIndex;
			}

			if (parts.length === 0) return;
			if (lastIndex < value.length) {
				parts.push({ type: 'text', value: value.slice(lastIndex) });
			}
			parent.children.splice(index, 1, ...parts);
		});
	};
}
