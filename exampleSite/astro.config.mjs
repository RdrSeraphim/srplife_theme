import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import srplifeTheme from 'srplife-theme';

export default defineConfig({
	integrations: [
		mdx(),
		srplifeTheme({
			title: 'Rdr. Seraphim Pardee',
			description: 'The musings of an Orthodox Christian reader and software engineer.',
			author: 'Rdr. Seraphim Pardee',
			bio: "I'm a [[reader|reader]] in the [[oca|Orthodox Church in America]], specializing in rubrics and choir ministry (countertenor). I live in the world as a software engineer. Blessed to be a husband and dad of two.",
			locale: 'en-US',
			copyright: '© 2026 Rdr. Seraphim Pardee',
			baseURL: 'https://srp.life/',
			profileImage: 'images/me.jpg',
			contentRepo: 'https://github.com/rdrseraphim/blog',
			enableGitInfo: true,
			pagination: {
				pagerSize: 6,
			},
			menus: {
				main: [
					{ name: 'Home', url: '/', weight: 1 },
					{
						name: 'About',
						url: '/wiki/about',
						weight: 2,
						children: [
							{ name: 'Me', url: '/wiki/about-me', weight: 1 },
							{ name: 'This Blog', url: '/wiki/about-this-blog', weight: 2 },
							{ name: 'The Wiki', url: '/wiki/about-the-wiki', weight: 3 },
						],
					},
					{ name: 'Wiki', url: '/wiki/', weight: 3 },
					{ name: 'Friends', url: '/friends/', weight: 4 },
					{ name: 'Resources', url: '/resources/', weight: 5 },
				],
			},
			social: {
				twitter: 'RdrSeraphim',
			},
			socialLinks: {
				email: { icon: 'mail', order: 1, pack: 'lucide', url: 'mailto:me@srp.life' },
				mastodon: {
					icon: 'mastodon',
					order: 2,
					pack: 'simpleicons',
					url: 'https://defcon.social/@srp',
				},
				github: {
					icon: 'github',
					order: 3,
					pack: 'simpleicons',
					url: 'https://github.com/rdrseraphim',
				},
				linkedin: {
					icon: 'linkedin',
					order: 4,
					pack: 'simpleicons',
					url: 'https://www.linkedin.com/in/srpx',
				},
			},
			indieweb: {
				additionalName: 'R.',
				birthday: '1998-08-25',
				country: 'United States of America',
				emails: ['me@srp.life', 'srp@kerygma.digital'],
				familyName: 'Pardee',
				fullName: 'Rdr. Seraphim Pardee',
				givenName: 'Seraphim',
				honorificPrefix: 'Rdr.',
				jobTitle: 'Reader (minor clergy), Software Engineer',
				nicknames: ['srp', 'xsrp', 'SeraphimRP', 'RdrSeraphim'],
				note: "I'm a reader in the Orthodox Church in America, specializing in rubrics and choir ministry (countertenor). I live in the world as a software engineer. Blessed to be a husband and dad of two.",
				photoURL: 'https://srp.life/images/me.jpg',
				region: 'MI',
				regionFull: 'Michigan',
				sex: 'Male',
				urls: [
					'acct:blog@srp.life',
					'acct:srp@defcon.social',
					'https://defcon.social/@srp',
					'https://bsky.app/profile/srp.life',
					'https://x.com/RdrSeraphim',
					'https://github.com/RdrSeraphim',
					'https://gitlab.com/RdrSeraphim',
					'https://linkedin.com/in/srpx',
					'https://lobste.rs/u/srp',
					'https://news.ycombinator.com/user?id=xsrp',
					'https://en.wikipedia.org/wiki/User:Vypr',
				],
			},
			giscus: {
				category: 'Comments',
				categoryId: 'DIC_kwDOTSvrT84DA3SM',
				emitMetadata: '0',
				inputPosition: 'top',
				lang: 'en',
				loading: 'lazy',
				mapping: 'og:title',
				reactionsEnabled: '1',
				repo: 'rdrseraphim/blog',
				repoId: 'R_kgDOTSvrTw',
			},
			webmention: {
				pingbackURL: 'https://webmention.io/srp.life/xmlrpc',
				webmentionURL: 'https://webmention.io/srp.life/webmention',
			},
			search: {
				enabled: true,
			},
		}),
	],
});
