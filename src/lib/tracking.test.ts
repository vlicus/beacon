import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job } from '@lib/schemas/job'
import { OpenedJobSchema, type OpenedJob, type TrackedJob, type TrackingStatus } from '@lib/schemas/tracking'
import { activeCount, addMark, groupTracked, keyOf, MARKS_MAX, parseMarks, parseTracked, toOpenedJob, trackJob, visibleJobs } from '@lib/tracking'

const mark = (id: string, day = 1): OpenedJob => ({
	source: 'himalayas',
	external_id: id,
	title: 'Frontend Developer',
	company: 'Acme',
	url: `https://jobs.test/${id}`,
	opened_at: new Date(Date.UTC(2026, 0, day)).toISOString()
})

const tracked = (id: string, status: TrackingStatus, day = 1): TrackedJob => {
	const { opened_at, ...job } = mark(id, day)
	return { ...job, status, created_at: opened_at, updated_at: opened_at }
}

const job = (id: string, title = 'Frontend Developer') => ({ ...mark(id), title }) as unknown as Job

test('parseMarks: broken or foreign storage reads as no marks', () => {
	for (const raw of [null, '', '{', '{}', '[1]', 'null']) assert.deepEqual(parseMarks(raw), [])
})

test('parseMarks: one broken mark does not lose the good ones', () => {
	assert.deepEqual(parseMarks(JSON.stringify([mark('a'), { source: 'himalayas' }])), [mark('a')])
})

test('parseTracked: keeps the good jobs, and none with an unknown status or a link that is not https', () => {
	const good = tracked('a', 'APPLIED')
	const stored = [good, { ...good, status: 'HIRED' }, { ...good, url: 'javascript:alert(1)' }, null]
	assert.deepEqual(parseTracked(JSON.stringify(stored)), [good])
	assert.deepEqual(parseTracked('{'), [])
})

test('trackJob: a new job starts as opened, and opening one again keeps its status and date', () => {
	assert.deepEqual(trackJob([], mark('a', 3)), [tracked('a', 'OPENED', 3)])
	const jobs = [tracked('a', 'APPLIED', 1)]
	assert.equal(trackJob(jobs, mark('a', 5)), jobs)
})

test('addMark: opening a job again keeps its first date', () => {
	assert.deepEqual(addMark([mark('a', 1)], mark('a', 5)), [mark('a', 1)])
})

test('addMark: past the limit, the oldest mark goes', () => {
	const full = Array.from({ length: MARKS_MAX }, (_, index) => mark(String(index), index + 2))
	// The oldest is not the first in the list.
	const oldest = mark('oldest', 1)
	full[50] = oldest
	const next = addMark(full, mark('new', 400))
	assert.equal(next.length, MARKS_MAX)
	assert.ok(next.some(item => item.external_id === 'new'))
	assert.ok(!next.some(item => item.external_id === 'oldest'))
})

test('visibleJobs: hides the jobs tracked when the list loaded, not those tracked later nor those no longer tracked', () => {
	const jobs = [job('a'), job('b'), job('c')]
	const [a, b] = jobs.map(keyOf)
	assert.deepEqual(visibleJobs(jobs, new Set([a]), new Set([a, b])), [jobs[1], jobs[2]])
	assert.deepEqual(visibleJobs(jobs, new Set([a]), new Set()), jobs)
})

test('groupTracked: one group per status, the latest change first', () => {
	const groups = groupTracked([tracked('a', 'OPENED', 1), tracked('b', 'APPLIED', 2), tracked('c', 'OPENED', 3)])
	assert.deepEqual(
		groups.OPENED.map(item => item.external_id),
		['c', 'a']
	)
	assert.equal(groups.APPLIED.length, 1)
	assert.deepEqual(groups.ARCHIVED, [])
})

test('activeCount: the archived jobs do not count', () => {
	assert.equal(activeCount([tracked('a', 'OPENED'), tracked('b', 'APPLIED'), tracked('c', 'ARCHIVED')]), 2)
})

test('toOpenedJob: cuts a long title to what the table takes, without splitting an emoji', () => {
	const opened = toOpenedJob(job('a', `${'x'.repeat(299)}🚀${'y'.repeat(100)}`), new Date(Date.UTC(2026, 0, 1)))
	assert.ok(opened.title.length <= 300)
	assert.ok((opened.title as string & { isWellFormed(): boolean }).isWellFormed())
	assert.ok(OpenedJobSchema.safeParse(opened).success)
	assert.deepEqual(Object.keys(opened).sort(), ['company', 'external_id', 'opened_at', 'source', 'title', 'url'])
})

test('OpenedJobSchema: only https links', () => {
	for (const url of ['javascript:alert(1)', 'http://jobs.test/a', '//jobs.test']) {
		assert.ok(!OpenedJobSchema.safeParse({ ...mark('a'), url }).success, url)
	}
})
