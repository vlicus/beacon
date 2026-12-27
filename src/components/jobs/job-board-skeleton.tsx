import { useTranslations } from 'next-intl'
import { JobListSkeleton } from '@components/jobs/job-list'
import { Label } from '@components/ui/label'
import { Skeleton } from '@components/ui/skeleton'

/**
 * The home page's JobBoard while the server fetches it: the same boxes in the same places, so nothing moves when it
 * arrives. Keep its layout in step with SearchForm. Hidden from screen readers: the list announces the loading.
 */
export function JobBoardSkeleton() {
	const t = useTranslations('Jobs')
	return (
		<div className='grid gap-6'>
			<div aria-hidden className='grid gap-3'>
				<div className='grid gap-3'>
					<div className='grid gap-1.5'>
						<Label>{t('searchLabel')}</Label>
						<div className='flex gap-2'>
							<Box className='flex-1' />
							<Box className='w-22' />
						</div>
					</div>
					<div className='flex flex-wrap items-start gap-x-4 gap-y-3'>
						<SelectSkeleton label={t('countryLabel')} className='w-44 max-[359px]:w-40 min-[360px]:pointer-coarse:w-52' />
						{/* The button that unfolds the rest on a phone. */}
						<Box className='w-24 self-end sm:hidden' />
						<div className='contents max-sm:hidden'>
							<ChipsSkeleton label={t('provinceLabel')} />
							<SelectSkeleton label={t('workModeLabel')} />
						</div>
					</div>
					<div className='flex flex-wrap items-start gap-x-4 gap-y-3 max-sm:hidden'>
						<ChipsSkeleton label={t('techLabel')} />
						<SelectSkeleton label={t('levelLabel')} />
						<SelectSkeleton label={t('sinceLabel')} />
						<SelectSkeleton label={t('salaryLabel')} />
					</div>
				</div>
				{/* The line of SourcesStatus. */}
				<Skeleton className='my-0.5 h-4 w-64 max-w-full motion-reduce:animate-none' />
			</div>
			<JobListSkeleton board />
		</div>
	)
}

function Box(context: { className: string }) {
	return <Skeleton className={`h-8 rounded-lg motion-reduce:animate-none ${context.className}`} />
}

function SelectSkeleton(context: { label: string; className?: string }) {
	const { label, className = 'w-44 pointer-coarse:w-50' } = context
	return (
		<div className='grid gap-1.5'>
			<Label>{label}</Label>
			<Box className={className} />
		</div>
	)
}

/** ChipsFilter's box, which grows to fill its row. */
function ChipsSkeleton(context: { label: string }) {
	return (
		<div className='grid grow basis-80 gap-1.5'>
			<Label>{context.label}</Label>
			<Box className='w-full' />
		</div>
	)
}
