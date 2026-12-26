'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { LostLighthouse } from '@components/layout/lost-lighthouse'
import { Button, buttonVariants } from '@components/ui/button'
import { Link } from '@i18n/navigation'
import cn from '@utils/cn'

/** What a page shows when it breaks, under the usual header. */
export default function ErrorPage(context: { error: unknown; retry: () => void }) {
	const { error, retry } = context
	const t = useTranslations('ErrorPage')

	useEffect(() => {
		console.error(error)
	}, [error])

	return (
		<main className='mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-10 text-center'>
			<LostLighthouse />
			<div role='alert'>
				<h1 className='mt-8 text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
				<p className='mt-2 max-w-md text-pretty text-muted-foreground'>{t('text')}</p>
			</div>
			<div className='mt-6 flex flex-wrap justify-center gap-3'>
				<Button size='lg' className='px-4' onClick={() => retry()}>
					{t('retry')}
				</Button>
				<Link href='/' className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'border-input px-4')}>
					{t('jobs')}
				</Link>
			</div>
		</main>
	)
}
