import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { JobCard } from '@components/jobs/job-card'
import type { Job } from '@lib/schemas/job'

const NOW = new Date('2026-01-10T00:00:00Z')

const job: Job = {
	id: '00000000-0000-4000-8000-000000000000',
	source: 'himalayas',
	external_id: 'a',
	title: 'Frontend Developer',
	company: 'Acme',
	location: null,
	countries: [],
	provinces: [],
	url: 'https://jobs.test/a',
	description: '',
	tags: [],
	technologies: [],
	levels: [],
	work_mode: 'REMOTE',
	salary_min: null,
	salary_max: null,
	salary_currency: null,
	salary_eur: null,
	published_at: '2026-01-01T00:00:00Z',
	first_seen_at: '2026-01-01T00:00:00Z',
	last_seen_at: '2026-01-01T00:00:00Z'
}

const render = (opened: boolean) =>
	renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC' now={NOW}>
			<JobCard job={job} now={NOW} selectedTechs={[]} opened={opened} onOpen={() => {}} />
		</NextIntlClientProvider>
	)

const OPENED = />Abierta<\/span>/

test('an opened job says so in words, not only with a colour', () => {
	assert.match(render(true), OPENED)
	assert.doesNotMatch(render(false), OPENED)
})

test('the card says when the job was published, in words', () => {
	assert.match(render(false), /<time dateTime="2026-01-01T00:00:00Z">Publicada hace 1 semana<\/time>/)
})

test('the source link is the same in both', () => {
	const link = (html: string) => html.match(/<a [^>]*href="https:\/\/jobs\.test\/a".*?<\/a>/)?.[0]
	assert.ok(link(render(true)))
	assert.equal(link(render(true)), link(render(false)))
})
