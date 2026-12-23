import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { BoardTabs } from '@components/tracking/board-tabs'
import { TrackedRow } from '@components/tracking/tracked-row'
import type { TrackingStatus } from '@lib/schemas/tracking'

import type { ReactNode } from 'react'

const NOW = new Date('2026-01-10T00:00:00Z')

const render = (children: ReactNode) =>
	renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC' now={NOW}>
			{children}
		</NextIntlClientProvider>
	)

const row = (status: TrackingStatus, updated_at = '2026-01-09T00:00:00Z') =>
	render(
		<TrackedRow
			job={{
				source: 'himalayas',
				external_id: 'a',
				title: 'Frontend Developer',
				company: 'Acme',
				url: 'https://jobs.test/a',
				status,
				created_at: '2026-01-09T00:00:00Z',
				updated_at
			}}
			now={NOW}
			onStatus={() => {}}
			onRemove={() => {}}
		/>
	)

test('tabs: none while nothing is tracked', () => {
	assert.equal(render(<BoardTabs current='JOBS' hasAny={false} jobsHref='/' />), '')
})

test('tabs: two links, the current one marked', () => {
	const html = render(<BoardTabs current='TRACKING' hasAny count={3} jobsHref='/?tech=react' />)
	const links = html.match(/<a\b[^>]*>/g) ?? []
	assert.equal(links.length, 2)
	assert.match(links[0], /href="\/\?tech=react"/)
	assert.doesNotMatch(links[0], /aria-current/)
	assert.match(links[1], /href="\/seguimiento"/)
	assert.match(links[1], /aria-current="page"/)
	assert.match(html, /^<nav/)
	assert.match(html, /3/)
})

test('tabs: no number without active jobs', () => {
	for (const count of [0, undefined]) assert.doesNotMatch(render(<BoardTabs current='JOBS' hasAny count={count} jobsHref='/' />), />[^<]*\d[^<]*</)
})

test('row: each status shows every step it allows as a button, and never its own', () => {
	const labels = (status: TrackingStatus) => [...row(status).matchAll(/<button\b[^>]*>([^<]*)</g)].map(match => match[1])
	assert.deepEqual(labels('OPENED'), ['He aplicado', 'Archivar', 'Quitar'])
	assert.deepEqual(labels('APPLIED'), ['Archivar', 'Por confirmar', 'Quitar'])
	assert.deepEqual(labels('ARCHIVED'), ['He aplicado', 'Por confirmar', 'Quitar'])
})

test('row: a change newer than the page clock does not read as in the future', () => {
	const html = row('APPLIED', '2026-01-10T00:00:20Z')
	assert.match(html, /aplicada ahora/)
	assert.doesNotMatch(html, /dentro de/)
})

test('row: the title opens the original posting in a new tab, and each button names its job', () => {
	const html = row('OPENED')
	const link = html.match(/<a\b[^>]*>/)?.[0] ?? ''
	assert.match(link, /href="https:\/\/jobs\.test\/a"/)
	assert.match(link, /target="_blank"/)
	assert.match(link, /rel="noopener"/)
	assert.match(html, /aria-label="Quitar: Frontend Developer"/)
})
