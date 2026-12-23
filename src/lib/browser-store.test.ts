import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { createStore } from '@lib/browser-store'

let stored: Map<string, string>
let blocked: boolean

beforeEach(() => {
	stored = new Map()
	blocked = false
	const guard = () => {
		if (blocked) throw new DOMException('blocked', 'SecurityError')
	}
	const localStorage = {
		getItem(key: string) {
			guard()
			return stored.get(key) ?? null
		},
		setItem(key: string, value: string) {
			guard()
			stored.set(key, value)
		}
	}
	Object.assign(globalThis, { window: new EventTarget(), localStorage })
})

const parse = (raw: string | null): string[] => JSON.parse(raw ?? '[]')
const storageEvent = (key: string | null) => Object.assign(new Event('storage'), { key })

test('get gives the same object until the stored text changes, as useSyncExternalStore needs', () => {
	const store = createStore('k', parse)
	stored.set('k', '["a"]')
	assert.equal(store.get(), store.get())
	stored.set('k', '["b"]')
	assert.deepEqual(store.get(), ['b'])
})

test('a change here or in another tab reaches the listeners, until they leave', () => {
	const store = createStore('k', parse)
	let calls = 0
	const leave = store.subscribe(() => calls++)
	store.set(['a'])
	assert.equal(calls, 1)
	assert.equal(stored.get('k'), '["a"]')
	window.dispatchEvent(storageEvent('other'))
	assert.equal(calls, 1)
	window.dispatchEvent(storageEvent('k'))
	// null: the other tab cleared everything.
	window.dispatchEvent(storageEvent(null))
	assert.equal(calls, 3)
	leave()
	store.set(['b'])
	window.dispatchEvent(storageEvent('k'))
	assert.equal(calls, 3)
})

test('blocked storage: nothing throws, and the value lasts while the page is open', () => {
	blocked = true
	const store = createStore('k', parse)
	assert.deepEqual(store.get(), [])
	store.set(['a'])
	assert.deepEqual(store.get(), ['a'])
	assert.equal(store.get(), store.get())
	assert.ok(store.isUnsaved())
	blocked = false
	store.set(['b'])
	assert.ok(!store.isUnsaved())
})
