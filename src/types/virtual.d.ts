declare module 'virtual:srplife/config' {
	import type { ThemeConfig } from '../config.ts';
	export const themeConfig: ThemeConfig;
	export const siteRoot: string;
	export const outDir: string;
	export const contentDir: string;
	export const themeDir: string;
	export default themeConfig;
}
