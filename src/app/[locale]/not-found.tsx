import { getTranslations } from 'next-intl/server'
import { LostLighthouse } from '@components/layout/lost-lighthouse'
import { SiteFooter } from '@components/layout/site-footer'
import { buttonVariants } from '@components/ui/button'
import { Link } from '@i18n/navigation'

/** Any address Beacon does not have, inside the usual header and in the reader's language. */
export default async function NotFound() {
	const t = await getTranslations('NotFound')
	return (
		<>
			<main className='mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-10 text-center'>
				<LostLighthouse />
				<h1 className='mt-8 text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
				<p className='mt-2 max-w-md text-pretty text-muted-foreground'>{t('text')}</p>
				<Link href='/' className={buttonVariants({ size: 'lg', className: 'mt-6 px-4' })}>
					{t('jobs')}
				</Link>
			</main>
			<SiteFooter />
		</>
	)
}
