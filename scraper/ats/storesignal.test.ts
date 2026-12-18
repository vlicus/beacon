import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseBoardsCsv } from '@scraper/ats/storesignal'

const HEADER = 'ats,slug,company_name,open_jobs,board_url,api_url'

const csv = (...rows: string[]) => [HEADER, ...rows].join('\r\n') + '\r\n'

test('csv: quoted fields with commas and doubled quotes', () => {
	const boards = parseBoardsCsv(csv('greenhouse,acme,"Acme, ""Inc""",12,https://a.test,https://a.test/api'))
	assert.deepEqual(boards, [{ ats: 'greenhouse', slug: 'acme', company: 'Acme, "Inc"' }])
})

test('csv: CRLF lines, and rows of other systems or with missing columns are dropped', () => {
	const boards = parseBoardsCsv(
		csv(
			'lever,weloglobal,Welo,40,https://b.test,https://b.test/api',
			'personio,acme,Acme,30,https://c.test,https://c.test/api',
			'breezy,beta,Beta,20,https://d.test,https://d.test/api',
			'ashby,short,Short,10',
			'ashby,linear,Linear,5,https://e.test,https://e.test/api'
		)
	)
	assert.deepEqual(boards, [
		{ ats: 'lever', slug: 'weloglobal', company: 'Welo' },
		{ ats: 'ashby', slug: 'linear', company: 'Linear' }
	])
	assert.ok(boards.every(board => !board.company?.includes('\r')))
})

test('csv: a board listed twice is kept once, in list order', () => {
	const boards = parseBoardsCsv(
		csv(
			'workable,frontiersmedia,Frontiers,90,https://a.test,https://a.test/api',
			'recruitee,tether,Tether,50,https://b.test,https://b.test/api',
			'workable,frontiersmedia,Frontiers Media,3,https://a.test,https://a.test/api'
		)
	)
	assert.deepEqual(
		boards.map(board => `${board.ats}/${board.slug}/${board.company}`),
		['workable/frontiersmedia/Frontiers', 'recruitee/tether/Tether']
	)
})

test('csv: a slug that is not a plain name is dropped, so it cannot point a request at another host', () => {
	const boards = parseBoardsCsv(
		csv(
			'recruitee,evil.example/#,Evil,9,https://a.test,https://a.test/api',
			'greenhouse,../../x,Dots,9,https://a.test,https://a.test/api',
			'ashby,mistral.ai,Mistral,5,https://b.test,https://b.test/api',
			'lever,Acme_Corp-2,Acme,4,https://c.test,https://c.test/api'
		)
	)
	assert.deepEqual(
		boards.map(board => board.slug),
		['mistral.ai', 'Acme_Corp-2']
	)
})

test('csv: an empty company is null', () => {
	const [board] = parseBoardsCsv(csv('teamtailor,qtech,,8,https://a.test,https://a.test/api'))
	assert.equal(board.company, null)
})
