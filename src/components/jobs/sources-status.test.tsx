import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { SourceRun, SourcesDetail } from '@components/jobs/sources-status'
import { SOURCE_IDS } from '@lib/sources'
import type { RunSummary } from '@models/sources'

function render(summary: RunSummary) {
	return renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC' now={new Date('2026-12-21T07:00:00Z')}>
			<SourceRun summary={summary} />
		</NextIntlClientProvider>
	)
}

test('the company boards line links to the sources page in the same tab', () => {
	const html = render({ key: 'boards', failed: false, count: 2300, startedAt: '2026-12-21T06:00:00Z' })
	const anchor = html.match(/<a\b[^>]*>/)?.[0] ?? ''
	assert.match(anchor, /href="\/fuentes"/)
	assert.doesNotMatch(anchor, /target=/)
	assert.ok(!html.includes(es.Jobs.newTab))
})

test("a system's line links to its home page in a new tab and says so", () => {
	const html = render({ key: 'greenhouse', failed: false, count: 600, startedAt: '2026-12-21T06:00:00Z' })
	const anchor = html.match(/<a\b[^>]*>/)?.[0] ?? ''
	assert.match(anchor, /href="https:\/\/www.greenhouse.com"/)
	assert.match(anchor, /target="_blank"/)
	assert.ok(html.includes(es.Jobs.newTab))
})

test('while the runs load, the sources page holds one placeholder line per source', () => {
	// On the server the query is still pending, as in the browser before /api/sources answers.
	const html = renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC' now={new Date('2026-12-21T07:00:00Z')}>
			<SourcesDetail />
		</NextIntlClientProvider>
	)
	assert.equal(html.match(/data-slot="skeleton"/g)?.length, SOURCE_IDS.length)
})
