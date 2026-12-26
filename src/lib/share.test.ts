import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shareText } from '@lib/share'

type Nav = NonNullable<Parameters<typeof shareText>[2]>

/** A browser that keeps what it was asked to share and to copy. `share` null: it has no menu. */
function fakeNav(share: (() => Promise<void>) | null, copy = async () => {}) {
	const shared: ShareData[] = []
	const copied: string[] = []
	const nav: Record<string, unknown> = {
		clipboard: {
			writeText: async (text: string) => {
				await copy()
				copied.push(text)
			}
		}
	}
	if (share) {
		nav.share = async (data: ShareData) => {
			shared.push(data)
			await share()
		}
	}
	return { nav: nav as unknown as Nav, shared, copied }
}

const reject = (name: string) => async () => {
	throw new DOMException('no', name)
}

test('share: the device menu gets the title and the text, and nothing is copied', async () => {
	const { nav, shared, copied } = fakeNav(async () => {})
	assert.equal(await shareText('Job', 'text', nav), 'SHARED')
	assert.deepEqual(shared, [{ title: 'Job', text: 'text' }])
	assert.deepEqual(copied, [])
})

test('share: closing the menu copies nothing', async () => {
	const { nav, copied } = fakeNav(reject('AbortError'))
	assert.equal(await shareText('Job', 'text', nav), 'SHARED')
	assert.deepEqual(copied, [])
})

test('share: with no menu, or one that fails, the text is copied', async () => {
	for (const share of [null, reject('NotAllowedError')]) {
		const { nav, copied } = fakeNav(share)
		assert.equal(await shareText('Job', 'text', nav), 'COPIED')
		assert.deepEqual(copied, ['text'])
	}
})

test('share: says so when it cannot copy either', async () => {
	assert.equal(await shareText('Job', 'text', fakeNav(null, reject('NotAllowedError')).nav), 'FAILED')
	assert.equal(await shareText('Job', 'text', {} as Nav), 'FAILED')
})
