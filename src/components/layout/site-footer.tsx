import type { ComponentProps } from 'react'
import { useTranslations } from 'next-intl'
import { EmailLink } from '@components/layout/email-link'
import Icon from '@components/ui/icon'
import { Link } from '@i18n/navigation'
import { CONTACT } from '@lib/contact'
import cn from '@utils/cn'

// At least 24 px when a phone shows only the icon, and a 44 px touch area through the after: inset, like the Sheet's close button.
const LINK =
	'relative inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 rounded-sm outline-none after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

function Dot() {
	return <span aria-hidden>·</span>
}

/**
 * Who made Beacon, how to reach them and where the jobs come from, in one line. Phones get shorter words and bare icons, so every link
 * carries its full name in aria-label. Works in Server and Client Components alike.
 */
export function FooterLinks() {
	const t = useTranslations('Footer')
	// aria-label replaces a link's content, so the new-tab note goes in the label rather than an sr-only span.
	const tJobs = useTranslations('Jobs')

	return (
		// Below 360 px the gaps narrow, so the line still fits at 320 px (12 px short with gap-x-2).
		<p className='flex flex-wrap items-center justify-center gap-x-2 gap-y-1 max-[360px]:gap-x-1.5 text-sm text-muted-foreground dark:text-primary'>
			<span className='hidden sm:inline'>{t('madeBy', { name: CONTACT.name })}</span>
			<span className='sm:hidden'>{CONTACT.name}</span>
			<Dot />
			{/* No copy button on phones: they nearly always have a mail app, and a long press on the link copies the address. */}
			<EmailLink aria-label={t('emailLabel', { email: CONTACT.email })} className={LINK} buttonClassName={cn(LINK, 'hidden sm:inline-flex')}>
				<span className='hidden sm:inline'>{CONTACT.email}</span>
				<span className='sm:hidden'>{t('email')}</span>
			</EmailLink>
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
			<Dot />
			<Link href='/fuentes' className={LINK}>
				{t('sources')}
			</Link>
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
