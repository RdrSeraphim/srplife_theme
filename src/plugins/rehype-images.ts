import { visit } from 'unist-util-visit';

function hasClass(node: any, className: string): boolean {
	const cls = node?.properties?.className;
	if (Array.isArray(cls)) return cls.includes(className);
	if (typeof cls === 'string') return cls.split(/\s+/).includes(className);
	return false;
}

function isWhitespaceOnly(nodes: any[]): boolean {
	return nodes.every(
		(n) => (n.type === 'text' && !n.value.trim()) || (n.type === 'element' && n.tagName === 'br'),
	);
}

function trimTrailingWhitespace(nodes: any[]): any[] {
	const out = [...nodes];
	while (out.length > 0) {
		const last = out[out.length - 1];
		if (last.type === 'text' && !last.value.trim()) {
			out.pop();
		} else if (last.type === 'element' && last.tagName === 'br') {
			out.pop();
		} else if (last.type === 'text') {
			out[out.length - 1] = { ...last, value: last.value.replace(/\s+$/, '') };
			break;
		} else {
			break;
		}
	}
	return out;
}

function trimLeadingWhitespace(nodes: any[]): any[] {
	const out = [...nodes];
	while (out.length > 0) {
		const first = out[0];
		if (first.type === 'text' && !first.value.trim()) {
			out.shift();
		} else if (first.type === 'element' && first.tagName === 'br') {
			out.shift();
		} else if (first.type === 'text') {
			out[0] = { ...first, value: first.value.replace(/^\s+/, '') };
			break;
		} else {
			break;
		}
	}
	return out;
}

function buildImageFigure(imgNode: any): any {
	const props = imgNode.properties ?? {};
	const caption = typeof props.alt === 'string' ? props.alt : '';
	const title = typeof props.title === 'string' ? props.title : '';

	const nextProps: Record<string, any> = {
		...props,
		className: ['kg-image'],
		loading: props.loading ?? 'lazy',
		decoding: props.decoding ?? 'async',
	};
	if (title) {
		nextProps.alt = title;
		delete nextProps.title;
	}

	const figChildren: any[] = [
		{
			...imgNode,
			properties: nextProps,
		},
	];

	if (caption) {
		figChildren.push({
			type: 'element',
			tagName: 'figcaption',
			properties: {},
			children: [
				{
					type: 'element',
					tagName: 'span',
					properties: { style: 'white-space: pre-wrap;' },
					children: [{ type: 'text', value: caption }],
				},
			],
		});
	}

	return {
		type: 'element',
		tagName: 'figure',
		properties: {
			className: caption
				? ['kg-card', 'kg-image-card', 'kg-card-hascaption']
				: ['kg-card', 'kg-image-card'],
		},
		children: figChildren,
	};
}

export function rehypeSrplifeImages() {
	return (tree: any) => {
		visit(tree, 'element', (node: any, index: number | undefined, parent: any) => {
			if (!parent || index === undefined) return;
			if (node.tagName !== 'p') return;
			if (
				hasClass(parent, 'kg-gallery-image') ||
				hasClass(parent, 'kg-gallery-card') ||
				parent.tagName === 'figure'
			) {
				return;
			}

			const children: any[] = node.children ?? [];
			const hasImg = children.some((c) => c?.type === 'element' && c.tagName === 'img');
			if (!hasImg) return;

			const replacements: any[] = [];
			let buffer: any[] = [];

			const flushParagraph = () => {
				const trimmed = trimTrailingWhitespace(trimLeadingWhitespace(buffer));
				if (trimmed.length > 0 && !isWhitespaceOnly(trimmed)) {
					replacements.push({
						type: 'element',
						tagName: 'p',
						properties: { ...(node.properties ?? {}) },
						children: trimmed,
					});
				}
				buffer = [];
			};

			for (const child of children) {
				if (child?.type === 'element' && child.tagName === 'img') {
					flushParagraph();
					replacements.push(buildImageFigure(child));
				} else {
					buffer.push(child);
				}
			}
			flushParagraph();

			if (replacements.length > 0) {
				parent.children.splice(index, 1, ...replacements);
				return index + replacements.length;
			}
		});
	};
}
