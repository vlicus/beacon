import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { JobMeta } from '@components/jobs/job-meta'
import type { Job } from '@lib/schemas/job'

/** A company board job, as the ingest stores it: no categories, technologies or levels, and no stated work mode. */
const boardJob: Job = {
	id: '00000000-0000-4000-8000-000000000001',
	source: 'greenhouse',
	external_id: '1',
	title: 'Backend Engineer',
	company: 'Acme',
	location: 'Madrid, Community of Madrid, Spain; Barcelona, Catalonia, Spain; Madrid',
	countries: ['ES'],
	provinces: ['madrid', 'barcelona'],
	url: 'https://job-boards.greenhouse.io/acme/jobs/1',
	description: '',
	tags: [],
	technologies: [],
	levels: [],
	work_mode: 'UNKNOWN',
	salary_min: null,
	salary_max: null,
	salary_currency: null,
	salary_eur: null,
	published_at: '2026-12-18T09:00:00+00:00',
	first_seen_at: '2026-12-18T09:00:00+00:00',
	last_seen_at: '2026-12-18T09:00:00+00:00'
}

function renderMeta(job: Job) {
	return renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC'>
			<JobMeta job={job} selectedTechs={[]} />
		</NextIntlClientProvider>
	)
}

test('JobMeta: a company board job shows its cities, says the work mode is not stated, and leaves no empty item', () => {
	const html = renderMeta(boardJob)
	assert.ok(html.includes('Acme · Madrid, Barcelona'), html)
	assert.ok(html.includes('Modalidad sin indicar'), html)
	assert.ok(!html.includes('<li></li>'), html)
	assert.ok(!html.includes('Sin categoría'), html)
})
