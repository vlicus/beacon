'use client'

import { useState, type ComponentProps } from 'react'
import { useTranslations } from 'next-intl'
import Icon, { type IconType } from '@components/ui/icon'
import { CONTACT } from '@lib/contact'
import cn from '@utils/cn'

type CopyState = 'IDLE' | 'COPIED' | 'FAILED'

const ICONS: Record<CopyState, IconType> = { IDLE: 'lucide:copy', COPIED: 'lucide:check', FAILED: 'lucide:x' }

type Props = ComponentProps<'a'> & { buttonClassName?: string }

/**
 * Beacon's email as a mailto link, followed by a button that copies it. A mailto link does nothing where no mail app
 * is set up, as with webmail on Windows, so a click on the link copies the address too and the button shows the result.
 */
export function EmailLink(context: Props) {
	const { buttonClassName, children, ...props } = context
	const t = useTranslations('Footer')
	const [copy, setCopy] = useState<CopyState>('IDLE')

	// Back to the copy icon after a moment, so the next click shows its own result.
	// useEffect(() => {
	// 	if (copy === 'IDLE') return
	// 	const timer = setTimeout(() => setCopy('IDLE'), 2000)
	// 	return () => clearTimeout(timer)
	// }, [copy])

	async function copyEmail() {
		try {
			await navigator.clipboard.writeText(CONTACT.email)
			setCopy('COPIED')
		} catch {
			setCopy('FAILED')
		}
	}

	let status = ''
	if (copy === 'COPIED') status = t('emailCopied')
	if (copy === 'FAILED') status = t('copyEmailFailed')

	return (
		<>
			{/* No preventDefault: the mail app still opens where there is one. */}
			<a href={`mailto:${CONTACT.email}`} onClick={copyEmail} {...props}>
				{children}
			</a>
			<button type='button' aria-label={t('copyEmail')} onClick={copyEmail} className={cn('cursor-pointer', buttonClassName)}>
				<Icon icon={ICONS[copy]} aria-hidden className='size-4' />
			</button>
			{/* Always in the page, so screen readers already watch it when the text arrives. */}
			<span role='status' className='sr-only'>
				{status}
			</span>
		</>
	)
}
