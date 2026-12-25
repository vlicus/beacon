import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { EmailLink } from '@components/layout/email-link'
import { SiteFooter } from '@components/layout/site-footer'
import { getPathname } from '@i18n/navigation'
import { ACCOUNTS } from '@lib/accounts'
import { CONTACT } from '@lib/contact'

const WITH_ACCOUNTS = ['without', 'with', 'purpose', 'where', 'providers', 'who', 'country', 'visits', 'delete', 'rights'] as const
const WITHOUT_ACCOUNTS = ['local.stored', 'local.purpose', 'local.providers', 'local.country', 'visits', 'local.delete', 'rights'] as const

const LINK = 'rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('PrivacyPage')
	return { title: t('metaTitle'), description: t('metaDescription'), alternates: { canonical: getPathname({ href: '/privacy', locale: await getLocale() }) } }
}

/** What Beacon keeps about a reader, in plain words. Change it before the site keeps or shows anything else. */
export default async function PrivacyPage() {
	const t = await getTranslations('PrivacyPage')
	let intro = t('local.intro')
	let sections: readonly (typeof WITH_ACCOUNTS | typeof WITHOUT_ACCOUNTS)[number][] = WITHOUT_ACCOUNTS
	if (ACCOUNTS) {
		intro = t('intro')
		sections = WITH_ACCOUNTS
	}

	return (
		<>
			<main className='mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10'>
				<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
				<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{intro}</p>
				{sections.map(section => (
					<section key={section} aria-labelledby={`privacy-${section}`} className='mt-8 max-w-2xl'>
						<h2 id={`privacy-${section}`} className='text-lg font-semibold tracking-tight'>
							{t(`${section}.title`)}
						</h2>
						<p className='mt-3 text-pretty'>{t(`${section}.text`)}</p>
					</section>
				))}
				<section aria-labelledby='privacy-contact' className='mt-8 max-w-2xl'>
					<h2 id='privacy-contact' className='text-lg font-semibold tracking-tight'>
						{t('contactTitle')}
					</h2>
					<p className='mt-3 text-pretty'>
						{t.rich('contact', {
							name: CONTACT.name,
							email: CONTACT.email,
							// One span, so a line break never parts the address from its copy button.
							mail: chunks => (
								<span className='whitespace-nowrap'>
									<EmailLink
										className={LINK}
										buttonClassName='inline-flex size-6 items-center justify-center rounded-sm align-middle outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'>
										{chunks}
									</EmailLink>
								</span>
							)
						})}
					</p>
				</section>
			</main>
			<SiteFooter />
		</>
	)
}
