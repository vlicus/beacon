import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { AiPromptDialog } from '@components/ai-prompt-dialog'
import { SiteFooter } from '@components/layout/site-footer'

const STEPS = ['open', 'paste', 'cv', 'link'] as const
const TIPS = ['names', 'pdf', 'years', 'place', 'salary'] as const

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('AiPage')
	return { title: t('metaTitle'), description: t('metaDescription'), alternates: { canonical: '/ai' } }
}

/** The reader's own AI turns their CV into a Beacon search URL; Beacon never receives the CV. */
export default async function AiPage() {
	const t = await getTranslations('AiPage')

	return (
		<>
			<main className='mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10'>
				<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
				<p className='mt-2 max-w-2xl text-pretty text-muted-foreground'>{t('intro')}</p>

				<section aria-labelledby='ai-steps' className='mt-8 max-w-2xl'>
					<h2 id='ai-steps' className='text-lg font-semibold tracking-tight'>
						{t('stepsTitle')}
					</h2>
					<ol className='mt-3 list-decimal space-y-2 pl-5 text-pretty marker:text-muted-foreground'>
						{STEPS.map(step => (
							<li key={step}>{t(`steps.${step}`)}</li>
						))}
					</ol>
					<div className='mt-5'>
						<AiPromptDialog />
					</div>
				</section>

				<section aria-labelledby='ai-tips' className='mt-10 max-w-2xl'>
					<h2 id='ai-tips' className='text-lg font-semibold tracking-tight'>
						{t('tipsTitle')}
					</h2>
					<ul className='mt-3 list-disc space-y-2 pl-5 text-pretty marker:text-muted-foreground'>
						{TIPS.map(tip => (
							<li key={tip}>{t(`tips.${tip}`)}</li>
						))}
					</ul>
				</section>
			</main>
			<SiteFooter />
		</>
	)
}
