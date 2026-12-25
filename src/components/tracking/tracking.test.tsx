import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { BoardTabs } from '@components/tracking/board-tabs'
import { LocalBackup } from '@components/tracking/local-backup'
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

test('tabs: four links, the current one marked, and a count on the three of the tracking', () => {
	const html = render(<BoardTabs current='OPENED' search='tech=react,typescript' counts={{ OPENED: 3, APPLIED: 120, ARCHIVED: 7 }} />)
	const links = html.match(/<a\b[^>]*>/g) ?? []
	assert.equal(links.length, 4)
	assert.match(links[0], /href="\/\?tech=react,typescript"/)
	assert.doesNotMatch(links[0], /aria-current/)
	assert.match(links[1], /href="\/seguimiento"/)
	assert.match(links[1], /aria-current="page"/)
	assert.match(links[2], /href="\/aplicadas"/)
	assert.doesNotMatch(links[2], /aria-current/)
	assert.match(links[3], /href="\/archivadas"/)
	const names = [...html.matchAll(/<a\b[^>]*>(.*?)<\/a>/g)].map(match => match[1].replace(/<[^>]*>/g, ''))
	assert.deepEqual(names, ['Ofertas', 'Seguimiento 3', 'Aplicadas 99+', 'Archivadas 7'])
	assert.match(html, /^<nav/)
})

test('backup: its button is there before the browser knows the jobs, with its whole name', () => {
	const html = render(<LocalBackup />)
	assert.equal(html.match(/<button\b.*?<\/button>/)?.[0].replace(/<[^>]*>/g, ''), 'Copia de todo')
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
