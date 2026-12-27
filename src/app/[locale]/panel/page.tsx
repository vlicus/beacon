import type { Metadata } from 'next'
import type { AriaAttributes } from 'react'
import { Suspense } from 'react'
import { io } from 'next/cache'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import { OwnerMark } from '@components/panel/owner-mark'
import { VisitsChart } from '@components/panel/visits-chart'
import { RenderElse, RenderIf } from '@components/render'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Input } from '@components/ui/input'
import { Label } from '@components/ui/label'
import { Skeleton } from '@components/ui/skeleton'
import { getPathname, Link } from '@i18n/navigation'
import { PERIODS, readReport, TokenError, toPeriod, type Period, type Report, type Row } from '@lib/server/analytics'
import { isPanelOpen, panelEnv } from '@lib/server/panel'
import { errorText } from '@lib/server/session'

/** The longest list shows this many rows. */
const MAX_ROWS = 10

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('Panel')
	return { title: t('title'), alternates: { canonical: getPathname({ href: '/panel', locale: await getLocale() }) }, robots: { index: false } }
}

/** The owner's private page: how many people visit Beacon, from which country and from where. Nothing links to it. */
export default async function PanelPage(context: PageProps<'/[locale]/panel'>) {
	const { searchParams } = context
	if (!panelEnv()) notFound()
	const t = await getTranslations('Panel')

	return (
		<main className='mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-10'>
			<h1 className='text-2xl font-semibold tracking-tight text-balance sm:text-[1.75rem]'>{t('title')}</h1>
			<Suspense fallback={<Skeleton className='mt-6 h-64' />}>
				<Panel searchParams={searchParams} />
			</Suspense>
		</main>
	)
}

/** The password form or the visits. Apart from the page, because the cookie and the URL belong to each request. */
async function Panel(context: { searchParams: PageProps<'/[locale]/panel'>['searchParams'] }) {
	const { period, error } = await context.searchParams
	// The session's end is compared with the current time, which belongs to each request (as on the home page).
	await io()
	const env = panelEnv()
	// Not RenderIf: it is a Client Component, so the visits would reach the browser even while it hides them.
	if (!env || !isPanelOpen(await cookies(), env.password, process.env.NODE_ENV === 'production')) return <PasswordForm failed={error !== undefined} />
	return <Visits token={env.token} period={toPeriod(period)} />
}

async function PasswordForm(context: { failed: boolean }) {
	const { failed } = context
	const t = await getTranslations('Panel')

	return (
		<form action='/api/panel/login' method='post' className='mt-6 grid max-w-xs gap-3'>
			<RenderIf value={failed}>
				<Alert variant='destructive'>
					<Alert.Description>{t('wrongPassword')}</Alert.Description>
				</Alert>
			</RenderIf>
			<Label htmlFor='panel-password'>{t('password')}</Label>
			<Input id='panel-password' name='password' type='password' autoComplete='current-password' required />
			<Button type='submit' className='w-fit'>
				{t('enter')}
			</Button>
		</form>
	)
}

async function Visits(context: { token: string; period: Period }) {
	const { token, period } = context
	const t = await getTranslations('Panel')

	let report: Report | undefined
	let problem = ''
	try {
		report = await readReport(token, period)
	} catch (error) {
		console.error('Panel:', errorText(error))
		problem = t('unavailable')
		if (error instanceof TokenError) problem = t('tokenRejected')
	}

	return (
		<>
			<OwnerMark />
			<div className='mt-6 flex flex-wrap items-center justify-between gap-3'>
				<nav aria-label={t('period')} className='flex flex-wrap gap-1'>
					{PERIODS.map(item => (
						<PeriodLink key={item} period={item} current={item === period}>
							{t(`periods.${item}`)}
						</PeriodLink>
					))}
				</nav>
				<form action='/api/panel/logout' method='post'>
					<Button type='submit' variant='outline'>
						{t('signOut')}
					</Button>
				</form>
			</div>
			<RenderIf value={problem}>
				<Alert variant='destructive' className='mt-6'>
					<Alert.Description>{problem}</Alert.Description>
				</Alert>
			</RenderIf>
			<VisitsReport report={report} />
		</>
	)
}

function PeriodLink(context: { period: Period; current: boolean; children: string }) {
	const { period, current, children } = context
	let ariaCurrent: AriaAttributes['aria-current']
	if (current) ariaCurrent = 'true'
	return (
		<Link
			href={{ pathname: '/panel', query: { period } }}
			aria-current={ariaCurrent}
			className='rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-current:bg-muted aria-current:text-foreground'>
			{children}
		</Link>
	)
}

async function VisitsReport(context: { report: Report | undefined }) {
	const { report } = context
	if (!report) return null
	const { unit } = report
	const t = await getTranslations('Panel')
	const format = await getFormatter()
	const countryNames = new Intl.DisplayNames([await getLocale()], { type: 'region' })

	/** Vercel cuts the days in UTC; the hours are the owner's. */
	function momentLabel(at: string) {
		if (unit === 'day') return format.dateTime(new Date(at), { day: 'numeric', month: 'short', timeZone: 'UTC' })
		return format.dateTime(new Date(at), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })
	}

	function countryName(code: string) {
		if (/^[A-Z]{2}$/.test(code)) return countryNames.of(code) ?? code
		return code || '?'
	}

	let chartTitle = t('byDay')
	if (unit === 'hour') chartTitle = t('byHour')

	return (
		<div className='mt-6 grid gap-8'>
			<div>
				<p className='text-xl font-semibold'>{t('totals', { visitors: report.visitors, pageviews: report.pageviews })}</p>
				<p className='mt-1 max-w-2xl text-sm text-pretty text-muted-foreground'>{t('note')}</p>
			</div>
			<VisitsChart title={chartTitle} columns={report.timeline.map(({ at, visitors, pageviews }) => ({ label: momentLabel(at), visitors, pageviews }))} />
			<div className='grid gap-8 sm:grid-cols-3'>
				<Ranking title={t('countries')} empty={t('noVisits')} rows={report.countries.map(row => ({ ...row, name: countryName(row.name) }))} />
				<Ranking title={t('sources')} empty={t('noVisits')} rows={report.sources.map(row => ({ ...row, name: row.name || t('unknown') }))} />
				<Ranking title={t('refs')} empty={t('noRefs')} rows={report.refs} />
			</div>
		</div>
	)
}

function Ranking(context: { title: string; empty: string; rows: Row[] }) {
	const { title, empty, rows } = context
	return (
		<section>
			<h2 className='text-lg font-semibold tracking-tight'>{title}</h2>
			<RenderIf value={rows.length > 0}>
				<ul className='mt-2 divide-y text-sm'>
					{rows.slice(0, MAX_ROWS).map(row => (
						<li key={row.name} className='flex justify-between gap-3 py-1.5'>
							<span className='min-w-0 wrap-anywhere'>{row.name}</span>
							<span className='tabular-nums'>{row.visitors}</span>
						</li>
					))}
				</ul>
			</RenderIf>
			<RenderElse value={rows.length > 0}>
				<p className='mt-2 text-sm text-muted-foreground'>{empty}</p>
			</RenderElse>
		</section>
	)
}
