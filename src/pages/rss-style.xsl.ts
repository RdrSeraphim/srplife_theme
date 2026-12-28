import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';
import { themeDir } from 'virtual:srplife/config';

export const GET: APIRoute = () => {
	const xslPath = path.join(themeDir, 'src/assets/static/rss-style.xsl');
	const xsl = fs.readFileSync(xslPath, 'utf8');
	return new Response(xsl, {
		headers: { 'Content-Type': 'application/xslt+xml; charset=utf-8' },
	});
};
