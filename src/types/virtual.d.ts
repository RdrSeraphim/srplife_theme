declare module 'virtual:srplife/config' {
	export const themeConfig: import('../config.ts').ThemeConfig;
	export const siteRoot: string;
	export const outDir: string;
	export const contentDir: string;
	export const themeDir: string;
	export default themeConfig;
}
