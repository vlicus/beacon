import { useTranslations } from 'next-intl'
import Icon from '@components/ui/icon'
import { CONTACT } from '@lib/contact'
import cn from '@utils/cn'

// min-h-6 min-w-6: a 24 px target even when a phone shows only the icon.
const LINK =
	'inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

function Dot() {
	return <span aria-hidden>·</span>
}

/**
 * Who made Beacon and how to reach them, in one line. Phones get shorter words and bare icons, so every link
 * carries its full name in aria-label. Works in Server and Client Components alike.
 */
export function FooterLinks() {
	const t = useTranslations('Footer')

	return (
		<p className='flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground'>
			<span className='hidden sm:inline'>{t('madeBy', { name: CONTACT.name })}</span>
			<span className='sm:hidden'>{CONTACT.name}</span>
			<Dot />
			<a href={`mailto:${CONTACT.email}`} aria-label={t('emailLabel', { email: CONTACT.email })} className={LINK}>
				<span className='hidden sm:inline'>{CONTACT.email}</span>
				<span className='sm:hidden'>{t('email')}</span>
			</a>
			<Dot />
			<a href={CONTACT.linkedin} target='_blank' rel='noopener' aria-label={t('linkedinLabel', { name: CONTACT.name })} className={LINK}>
				<Icon icon='fa:linkedin' aria-hidden className='size-4' />
				<span className='hidden sm:inline'>LinkedIn</span>
			</a>
			<Dot />
			<a href={CONTACT.github} target='_blank' rel='noopener' aria-label={t('githubLabel')} className={LINK}>
				<Icon icon='fa:github' aria-hidden className='size-4' />
				<span className='hidden sm:inline'>GitHub</span>
			</a>
		</p>
	)
}

type Props = {
	className?: string
}

/** The footer at the end of a page, as wide as its main. The home page floats it instead (FloatingFooter). */
export function SiteFooter(context: Props) {
	const { className } = context

	return (
		<footer className={cn('border-t', className)}>
			<div className='mx-auto w-full max-w-5xl px-4 py-4'>
				<FooterLinks />
			</div>
		</footer>
	)
}
