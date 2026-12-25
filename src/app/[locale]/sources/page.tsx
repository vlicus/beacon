import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import { SourcesDetail } from '@components/jobs/sources-status'
import { EmailLink } from '@components/layout/email-link'
import { SiteFooter } from '@components/layout/site-footer'
import { getPathname } from '@i18n/navigation'
import { CONTACT } from '@lib/contact'
import { SOURCE_IDS, SOURCES } from '@lib/sources'

const STORESIGNAL_LIST = 'https://github.com/storesignalhq/ats-job-boards'
const CC_BY_4 = 'https://creativecommons.org/licenses/by/4.0/'

const LINK = 'rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'

// The company systems, in the order of SOURCE_IDS: every source but Himalayas.
const SYSTEMS = SOURCE_IDS.filter(id => id !== 'himalayas').map(id => SOURCES[id].label)

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('SourcesPage')
	return { title: t('metaTitle'), description: t('metaDescription'), alternates: { canonical: getPathname({ href: '/sources', locale: await getLocale() }) } }
}

/** Where the jobs come from, the credit the company list's licence asks for, and how a company gets its jobs taken down. */
export default async function SourcesPage() {
	const t = await getTranslations('SourcesPage')
	const tJobs = await getTranslations('Jobs')
	const format = await getFormatter()

	function externalLink(href: string) {
		return function ExternalLink(chunks: ReactNode) {
			return (
				<a href={href} target='_blank' rel='noopener' className={LINK}>
					{chunks}
					<span className='sr-only'> {tJobs('newTab')}</span>
				</a>
			)
		}
	}

	return (
		<>
			<main className='mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10'>
				<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
				<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('intro')}</p>

				<section aria-labelledby='sources-origin' className='mt-8 max-w-2xl'>
					<h2 id='sources-origin' className='text-lg font-semibold tracking-tight'>
						{t('originTitle')}
					</h2>
					<p className='mt-3 text-pretty'>
						{t.rich('origin', {
							himalayas: externalLink(SOURCES.himalayas.homepage),
							count: SYSTEMS.length,
							systems: format.list(SYSTEMS, { type: 'conjunction' })
						})}
					</p>
				</section>

				<section aria-labelledby='sources-status' className='mt-10 max-w-2xl'>
					<h2 id='sources-status' className='text-lg font-semibold tracking-tight'>
						{t('statusTitle')}
					</h2>
					<div className='mt-3'>
						<SourcesDetail />
					</div>
					<p className='mt-3 text-sm text-pretty text-muted-foreground'>{t('statusNote')}</p>
				</section>

				<section aria-labelledby='sources-companies' className='mt-10 max-w-2xl'>
					<h2 id='sources-companies' className='text-lg font-semibold tracking-tight'>
						{t('companiesTitle')}
					</h2>
					<p className='mt-3 text-pretty'>{t.rich('companies', { list: externalLink(STORESIGNAL_LIST), license: externalLink(CC_BY_4) })}</p>
				</section>

				<section aria-labelledby='sources-takedown' className='mt-10 max-w-2xl'>
					<h2 id='sources-takedown' className='text-lg font-semibold tracking-tight'>
						{t('takedownTitle')}
					</h2>
					<p className='mt-3 text-pretty'>
						{t.rich('takedown', {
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
