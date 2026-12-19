import type { ComponentProps } from 'react'
import { useTranslations } from 'next-intl'
import Icon from '@components/ui/icon'
import { CONTACT } from '@lib/contact'
import cn from '@utils/cn'

// At least 24 px when a phone shows only the icon, and a 44 px touch area through the after: inset, like the Sheet's close button.
const LINK =
	'relative inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 rounded-sm outline-none after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

function Dot() {
	return <span aria-hidden>·</span>
}

/**
 * Who made Beacon and how to reach them, in one line. Phones get shorter words and bare icons, so every link
 * carries its full name in aria-label. Works in Server and Client Components alike.
 */
export function FooterLinks() {
	const t = useTranslations('Footer')
	// aria-label replaces a link's content, so the new-tab note goes in the label rather than an sr-only span.
	const tJobs = useTranslations('Jobs')

	return (
		<p className='flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground dark:text-primary'>
			<span className='hidden sm:inline'>{t('madeBy', { name: CONTACT.name })}</span>
			<span className='sm:hidden'>{CONTACT.name}</span>
			<Dot />
			<a href={`mailto:${CONTACT.email}`} aria-label={t('emailLabel', { email: CONTACT.email })} className={LINK}>
				<span className='hidden sm:inline'>{CONTACT.email}</span>
				<span className='sm:hidden'>{t('email')}</span>
			</a>
			<Dot />
			<a
				href={CONTACT.linkedin}
				target='_blank'
				rel='noopener'
				aria-label={`${t('linkedinLabel', { name: CONTACT.name })} ${tJobs('newTab')}`}
				className={LINK}>
				<Icon icon='fa:linkedin' aria-hidden className='size-4' />
				<span className='hidden sm:inline'>LinkedIn</span>
			</a>
			<Dot />
			<a href={CONTACT.github} target='_blank' rel='noopener' aria-label={`${t('githubLabel')} ${tJobs('newTab')}`} className={LINK}>
				<Icon icon='fa:github' aria-hidden className='size-4' />
				<span className='hidden sm:inline'>GitHub</span>
			</a>
		</p>
	)
}

type Props = ComponentProps<'footer'> & {
	/** Less room above and below the links, for the floating bar. */
	compact?: boolean
}

/**
 * The footer at the end of a page. Its top line is as wide as the page's content, like the job cards, not the whole
 * screen. The home page floats it instead (FloatingFooter).
 */
export function SiteFooter(context: Props) {
	const { className, compact = false, ...props } = context

	return (
		<footer className={className} {...props}>
			<div className='mx-auto w-full max-w-5xl px-4'>
				<div className={cn('border-t py-4', { 'py-2': compact })}>
					<FooterLinks />
				</div>
			</div>
		</footer>
	)
}
