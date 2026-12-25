import type { ComponentProps } from 'react'
import { useTranslations } from 'next-intl'
import { EmailLink } from '@components/layout/email-link'
import Icon from '@components/ui/icon'
import { Link } from '@i18n/navigation'
import { CONTACT } from '@lib/contact'
import cn from '@utils/cn'

// At least 24 px when it shows only an icon. The after: inset widens the touch area as far as the gaps allow, without overlaps.
const LINK =
	'relative inline-flex min-h-6 min-w-6 items-center justify-center rounded-sm outline-none after:absolute after:-inset-x-2 after:-inset-y-1.5 sm:after:-inset-x-2.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

/**
 * Beacon's own pages on one side, and who made it and how to reach them on the other. Phones get the two groups as two
 * rows. Works in Server and Client Components alike.
 */
export function FooterLinks() {
	const t = useTranslations('Footer')
	// aria-label replaces a link's content, so the new-tab note goes in the label rather than an sr-only span.
	const tJobs = useTranslations('Jobs')

	return (
		<div className='flex flex-col items-center gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-between dark:text-primary'>
			<nav aria-label={t('pagesLabel')} className='flex items-center gap-4 sm:gap-5'>
				{/* Always here: a reader with an account sees no tabs in a new browser, and this is their way to sign in. */}
				<Link href='/tracking' className={LINK}>
					{t('tracking')}
				</Link>
				<Link href='/sources' className={LINK}>
					{t('sources')}
				</Link>
				<Link href='/privacy' className={LINK}>
					{t('privacy')}
				</Link>
				{/* The home page starts the tour when it finds the parameter, and drops it at the end. */}
				<Link href={{ pathname: '/', query: 'tour=1' }} className={LINK}>
					{t('tour')}
				</Link>
			</nav>
			<div className='flex items-center gap-5'>
				<span className='hidden lg:inline'>{t('madeBy', { name: CONTACT.name })}</span>
				<span className='lg:hidden'>{CONTACT.name}</span>
				{/* No copy button on phones: they nearly always have a mail app, and a long press on the link copies the address. */}
				<span className='inline-flex items-center gap-2'>
					<EmailLink
						aria-label={t('emailLabel', { email: CONTACT.email })}
						className={LINK}
						buttonClassName={cn(LINK, 'hidden after:left-0 sm:inline-flex')}>
						<span className='hidden md:inline'>{CONTACT.email}</span>
						<span className='md:hidden'>{t('email')}</span>
					</EmailLink>
				</span>
				<a
					href={CONTACT.linkedin}
					target='_blank'
					rel='noopener'
					aria-label={`${t('linkedinLabel', { name: CONTACT.name })} ${tJobs('newTab')}`}
					className={LINK}>
					<Icon icon='fa:linkedin' aria-hidden className='size-4' />
				</a>
				<a href={CONTACT.github} target='_blank' rel='noopener' aria-label={`${t('githubLabel')} ${tJobs('newTab')}`} className={LINK}>
					<Icon icon='fa:github' aria-hidden className='size-4' />
				</a>
			</div>
		</div>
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
