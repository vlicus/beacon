import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('NotFound')
	return { title: t('title') }
}

// This page only throws the 404: next dev has nothing to validate in it, and would report the throw as an error.
export const instant = false

/** Catches the addresses no page has: without it Next shows its own 404, in English and without the header. */
export default function UnknownPage() {
	notFound()
}
