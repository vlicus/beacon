import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DESCRIPTION_MAX, JobInputSchema, JobSchema, type JobInput } from '@lib/schemas/job'
import { LATIN_AMERICA } from '@lib/countries'
import { findTechnologies } from '@lib/technologies'
import body from '@scraper/fixtures/himalayas.json'
import { PartialFetchError, prepare, readQuick, sourcesToClean, toText } from '@scraper/ingest'
import { fetchAllJobs, normalize, QUICK_SEARCHES } from '@scraper/sources/himalayas'

// A real search response from 2026-12-15, trimmed to four jobs: a tech job with a yearly salary, a tech job
// with two seniorities and several countries, a job with no category, and a Sales job.
const LEFTOVER_HTML = /<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);/i
const [salaried, senior, uncategorized, sales] = body.jobs

const normalized = normalize(body)
const jobs = normalized.jobs.map(job => JobInputSchema.parse(job))
const byId = (raw: { guid: string }) => jobs.find(job => job.external_id === raw.guid)

test('himalayas: keeps tech and uncategorized jobs and drops the rest', () => {
	assert.equal(normalized.received, 4)
	assert.deepEqual(
		jobs.map(job => job.external_id),
		[salaried.guid, senior.guid, uncategorized.guid]
	)
	assert.equal(byId(sales), undefined)
})

test('himalayas: every kept job is plain text and links to its applicationLink', () => {
	for (const [raw, job] of [salaried, senior, uncategorized].map(raw => [raw, byId(raw)] as const)) {
		assert.ok(job)
		assert.ok(job.description.length > 0)
		assert.doesNotMatch(job.description, LEFTOVER_HTML)
		assert.equal(job.url, raw.applicationLink)
		assert.equal(job.work_mode, 'REMOTE')
		assert.equal(job.published_at, new Date(raw.pubDate * 1000).toISOString())
		assert.deepEqual(job.technologies, findTechnologies(`${job.title}\n${job.description}`))
	}
})

test('himalayas: categories become tags, and a job without one has none', () => {
	assert.deepEqual(byId(salaried)?.tags, salaried.parentCategories)
	assert.deepEqual(byId(uncategorized)?.tags, [])
})

test('himalayas: no location restriction means worldwide (null); countries are joined with semicolons', () => {
	assert.equal(byId(salaried)?.location, null)
	// Some country names hold a comma ("Palestine, State of"), so a comma could not split them again.
	assert.ok(senior.locationRestrictions.some(country => country.includes(',')))
	assert.equal(byId(senior)?.location, senior.locationRestrictions.join('; '))
})

test('himalayas: seniorities map to levels in level order', () => {
	assert.deepEqual(senior.seniority, ['Manager', 'Senior'])
	assert.deepEqual(byId(senior)?.levels, ['SENIOR', 'LEAD'])
})

test('himalayas: a yearly salary is kept in its own currency', () => {
	const job = byId(salaried)
	assert.equal(job?.salary_min, salaried.minSalary)
	assert.equal(job?.salary_max, salaried.maxSalary)
	assert.equal(job?.salary_currency, salaried.currency)
})

test('himalayas: countries are ISO codes, and none when open worldwide', () => {
	const several = byId(senior)?.countries ?? []
	for (const code of ['ES', 'GB', 'DE']) assert.ok(several.includes(code), code)
	assert.deepEqual(several, [...several].sort())
	assert.deepEqual(byId(salaried)?.countries, [])
	assert.deepEqual(byId(senior)?.provinces, [])
})

test('himalayas: a job whose places name no known country is dropped, not stored as worldwide', () => {
	const { jobs } = normalize({ jobs: [{ ...salaried, locationRestrictions: ['Atlantis'] }, { ...salaried, locationRestrictions: [] }] })
	assert.equal(jobs[0], null)
	assert.deepEqual(JobInputSchema.parse(jobs[1]).countries, [])
})

test('himalayas: match_key joins the company and the title', () => {
	assert.equal(byId(senior)?.match_key, 'look4it|sap program manager manufacturing industry')
})

test('JobSchema reads a row from before the company boards, with no match_key', () => {
	// The shape a row has in production until the first ingest after the push.
	const row = { ...jobs[0], id: crypto.randomUUID(), first_seen_at: jobs[0].published_at, last_seen_at: jobs[0].published_at, match_key: null }
	assert.equal(JobSchema.safeParse(row).success, true)
})

type Answer = Response | (() => Response)

/**
 * A fetch that answers Spain's search page by page from `spain` (1-based), and another country's from
 * `abroad`. A page left out is empty. It records every request.
 */
function fakeFetch(spain: Answer[], abroad: Record<string, Answer[]> = {}) {
	const requests: Request[] = []
	const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const request = new Request(input, init)
		requests.push(request)
		const { country, page } = searchOf(request)
		const pages = country === 'ES' ? spain : (abroad[country] ?? [])
		const answer = pages[Number(page) - 1] ?? emptyPage()
		if (typeof answer === 'function') return answer()
		return answer.clone()
	}
	return { fetch, requests }
}

const searchOf = (request: Request) => Object.fromEntries(new URL(request.url).searchParams)
const inSpain = (requests: Request[]) => requests.filter(request => searchOf(request).country === 'ES')
const emptyPage = () => page(0)
const NO_LIMIT = { now: Date.now, deadline: Infinity }

const page = (count: number) => Response.json({ jobs: Array.from({ length: count }, (_, i) => ({ ...salaried, guid: `${salaried.guid}-${count}-${i}` })) })

test('fetchAllJobs pages past a short page until an empty one, with the key on every request', async () => {
	const { fetch, requests } = fakeFetch([page(3), page(1), page(2), page(0)])
	const sleeps: number[] = []
	const found = await fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async ms => void sleeps.push(ms), key: 'test-key' })

	assert.equal(found.length, 6)
	assert.equal(inSpain(requests).length, 4)
	for (const request of requests) assert.equal(request.headers.get('authorization'), 'Bearer test-key')
	assert.ok(sleeps.every(ms => ms >= 1000))
})

test('fetchAllJobs waits Retry-After on a 429 and asks for the same page again', async () => {
	let calls = 0
	const first = () => {
		calls++
		if (calls === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '2' } })
		return page(0)
	}
	const { fetch, requests } = fakeFetch([first])
	const sleeps: number[] = []
	await fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async ms => void sleeps.push(ms), key: 'k' })

	assert.deepEqual(sleeps, [2000])
	assert.deepEqual(
		inSpain(requests).map(request => searchOf(request).page),
		['1', '1']
	)
})

test('fetchAllJobs asks for the same page again after a failed connection or a server error', async () => {
	const failures = [
		() => {
			throw new TypeError('fetch failed')
		},
		() => new Response(null, { status: 502 })
	]
	const second = () => {
		const fail = failures.shift()
		if (fail) return fail()
		return page(2)
	}
	const { fetch, requests } = fakeFetch([page(3), second])
	const found = await fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' })

	assert.equal(found.length, 5)
	assert.deepEqual(
		inSpain(requests).map(request => searchOf(request).page),
		['1', '2', '2', '2', '3']
	)
})

test('fetchAllJobs gives up on the third failed connection, and says why it failed', async () => {
	const down = () => {
		throw new TypeError('fetch failed', { cause: new Error('read ECONNRESET') })
	}
	const { fetch, requests } = fakeFetch([page(3), down])
	await assert.rejects(fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 3)
		assert.match(error.message, /ES page 2: .*fetch failed.*ECONNRESET/)
		return true
	})
	assert.equal(requests.length, 4)
})

test('fetchAllJobs does not ask again when the key is rejected', async () => {
	const { fetch, requests } = fakeFetch([new Response(null, { status: 401 })])
	await assert.rejects(fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }), /401/)
	assert.equal(requests.length, 1)
})

test('fetchAllJobs that fails partway hands over the pages it already read', async () => {
	const { fetch } = fakeFetch([page(3), page(2), new Response(null, { status: 503 })])
	await assert.rejects(fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 5)
		assert.match(error.message, /ES page 3 answered 503; saved the 5 jobs/)
		return true
	})
})

test('fetchAllJobs reads Spain first, then each Latin American country without the worldwide jobs', async () => {
	const oneJob = [page(1)]
	const abroad = Object.fromEntries(LATIN_AMERICA.map(country => [country, oneJob]))
	const { fetch, requests } = fakeFetch(oneJob, abroad)
	const found = await fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' })

	const searches = requests.map(searchOf).filter(search => search.page === '1')
	assert.deepEqual(
		searches.map(search => search.country),
		['ES', ...LATIN_AMERICA]
	)
	assert.equal(searches[0].exclude_worldwide, undefined)
	for (const search of searches.slice(1)) assert.equal(search.exclude_worldwide, 'true', search.country)
	for (const search of searches) {
		assert.equal(search.sort, 'recent')
		assert.equal(search.ai_training, 'hide')
	}
	assert.equal(found.length, 19)
})

test('a failure in a later search keeps every job read before it', async () => {
	const { fetch } = fakeFetch([page(3), page(2)], { AR: [page(2), new Response(null, { status: 503 })] })
	await assert.rejects(fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 7)
		assert.match(error.message, /AR page 2 answered 503; saved the 7 jobs/)
		return true
	})
})

test('toText keeps the case of headings', () => {
	assert.equal(toText('<h2>Job description</h2><p>Remote.</p>'), 'Job description\n\nRemote.')
})

test('JobSchema still reads a row whose technology left the dictionary', () => {
	const row = {
		...(jobs[0] as JobInput),
		technologies: ['retirada'],
		id: '00000000-0000-4000-8000-000000000001',
		first_seen_at: '2026-12-15T06:17:00+00:00',
		last_seen_at: '2026-12-15T06:17:00+00:00'
	}
	assert.deepEqual(JobSchema.parse(row).technologies, ['retirada'])
})

test("JobInputSchema refuses an amount the integer salary columns can't hold", () => {
	assert.equal(JobInputSchema.safeParse({ ...jobs[0], salary_max: 2_147_483_647 }).success, true)
	assert.equal(JobInputSchema.safeParse({ ...jobs[0], salary_max: 2_147_483_648 }).success, false)
	assert.equal(JobInputSchema.safeParse({ ...jobs[0], salary_eur: 2_147_483_648 }).success, false)
})

test('toText caps a description at the schema limit without splitting an emoji', () => {
	const text = toText(`<p>${'a'.repeat(DESCRIPTION_MAX - 1)}😀 and more</p>`)
	assert.equal(text.length, DESCRIPTION_MAX)
	assert.ok(text.isWellFormed())
})

test('prepare drops invalid items and repeated ids', () => {
	const job = jobs[0]
	const result = prepare([job, { ...job }, null, { ...job, url: 'not a url' }])
	assert.equal(result.jobs.length, 1)
	assert.equal(result.invalid, 2)
})

test('prepare fails a source whose jobs are all invalid, and names the first problem', () => {
	const job = jobs[0]
	assert.throws(() => prepare([{ ...job, url: 'not a url' }, null]), /all 2 jobs are invalid[\s\S]*url/)
	assert.deepEqual(prepare([]), { jobs: [], invalid: 0 })
})

test('a quick Himalayas run reads Spain and no other country', async () => {
	const { fetch, requests } = fakeFetch([page(2)], { MX: [page(1)] })
	const found = await fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }, QUICK_SEARCHES)
	assert.equal(found.length, 2)
	assert.equal(inSpain(requests).length, requests.length)
})

test('readQuick names one source, nothing without the flag, and refuses anything else', () => {
	assert.equal(readQuick(['--dry-run', '--quick=lever']), 'lever')
	assert.equal(readQuick(['--dry-run']), undefined)
	for (const arg of ['--quick', '--quick=', '--quick=full', '--quick=remotive']) assert.throws(() => readQuick([arg]), /one of himalayas/, arg)
})

test('sourcesToClean keeps only the sources whose run went well', () => {
	const logs = [
		{ source: 'himalayas', status: 'success' },
		{ source: 'ashby', status: 'error' }
	] as const
	assert.deepEqual(sourcesToClean([...logs]), ['himalayas'])
})

test('fetchAllJobs stops at its time limit and hands over the jobs read before it', async () => {
	let time = 0
	const { fetch } = fakeFetch([page(3), page(2)])
	// Reading Spain's first page takes the run past its limit.
	const sleep = async () => void (time = 100)
	await assert.rejects(fetchAllJobs({ fetch, sleep, key: 'k', now: () => time, deadline: 50 }), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 3)
		assert.match(error.message, /time limit before ES page 2/)
		return true
	})
})

test('a search that never ends hands over the jobs of the searches before it', async () => {
	const endless = Array.from({ length: 1001 }, () => page(1))
	const { fetch } = fakeFetch([page(2)], { AR: endless })
	await assert.rejects(fetchAllJobs({ ...NO_LIMIT, fetch, sleep: async () => {}, key: 'k' }), (error: unknown) => {
		assert.ok(error instanceof PartialFetchError)
		assert.equal(error.jobs.length, 2 + 1000)
		assert.match(error.message, /AR: no empty page after 1000 pages/)
		return true
	})
})
