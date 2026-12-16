'use client'

import type { ComponentProps } from 'react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'

/**
 * next-themes' provider. Its inline script only runs from the server's HTML: the language switch re-renders the root
 * layout, and React warns about a script it creates in the browser (next-themes issue #385). Typed as data there, it
 * doesn't.
 */
export function ThemeProvider(context: ComponentProps<typeof NextThemesProvider>) {
	let type = 'text/plain'
	if (typeof window === 'undefined') type = 'text/javascript'
	// next-themes puts suppressHydrationWarning on its script, so the browser keeps the server's type.
	return <NextThemesProvider {...context} scriptProps={{ type }} />
}
