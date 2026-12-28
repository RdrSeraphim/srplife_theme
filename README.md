# srplife_theme

An Astro theme (Sway / Catppuccin Mocha tiling WM aesthetic) for my blog at [srp.life](https://srp.life). You can find the content repo [here](https://github.com/RdrSeraphim/blog).

Previous iterations live on archive branches: `hugo` (the Hugo v5 theme), `cde` (the older Solaris/CDE Hugo theme), `ghost` (the Ghost theme), and `prometheus` (the even older Ghost theme).

## Usage

Install the theme in your Astro site (alongside `@astrojs/mdx` and `pagefind`), then wire up the integration and content collections:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import srplifeTheme from 'srplife-theme';

export default defineConfig({
	integrations: [
		mdx(),
		srplifeTheme({
			title: 'Your Site',
			baseURL: 'https://example.com/',
			// see src/config.ts for all options (menus, socialLinks, indieweb, giscus, webmention, search)
		}),
	],
});
```

```ts
// src/content.config.ts
import { defineSrplifeCollections } from 'srplife-theme/collections';

export const collections = defineSrplifeCollections('src/content');
```

See [exampleSite/astro.config.mjs](./exampleSite/astro.config.mjs) for a complete configuration.

## Authoring

Both **TOML (`+++`)** and **YAML (`---`)** frontmatter are supported. Alongside standard Markdown, the theme provides:

- **Callouts:** `:::callout{emoji="💡"} ... :::`
- **Galleries:** `:::gallery{caption="..."}` containing rows of `![alt](./img.jpg)` images
- **Wiki links / tooltips:** `[[slug]]` or `[[slug|label]]` (also supported in `bio`)
- **Abbreviations:** `:abbv[gr]{desc="Greek"}`
- **YouTube embeds:** `::yt[caption]{id="VIDEO_ID"}`
- **Standalone figures:** `::img[caption]{src="./img.jpg" alt="..."}`

Co-located post images are served directly in dev and converted to WebP with Sharp on production build. Unknown `:word` / `:number` tokens (e.g., Bible verses or Matrix handles) are preserved as plain text.

## Local Preview

- `npm run dev` — starts the Astro dev server using `exampleSite/` on `http://localhost:8787` (includes `draft: true` entries).
- `npm run build && npm run preview` — builds the production site (excluding drafts, optimizing images, generating RSS feeds, `/sitemap.xml`, and the Pagefind search index) and serves `exampleSite/dist/`.
- `npm run check` — runs `astro check` against `exampleSite/`.
