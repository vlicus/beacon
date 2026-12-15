/**
 * Sets `<html data-theme>` from the choice saved by the theme button, else from the system, and keeps
 * following the system while nothing is saved. The layout inlines it in `<head>` as source text, so it
 * runs before the first paint and can use no imports or outside variables.
 */
export function applyTheme() {
	try {
		const media = matchMedia('(prefers-color-scheme: dark)')
		const apply = () => {
			document.documentElement.dataset.theme = localStorage.getItem('theme') ?? (media.matches ? 'dark' : 'light')
		}
		apply()
		media.addEventListener('change', apply)
	} catch {
		// No localStorage (blocked storage): the page stays light.
	}
}
