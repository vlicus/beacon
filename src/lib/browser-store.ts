/**
 * A value in the browser's storage, for useSyncExternalStore. Storage can be blocked, full or edited by the reader:
 * nothing here throws, and a value that can't be saved lasts while the page is open.
 */
export function createStore<T>(key: string, parse: (raw: string | null) => T, storage: () => Storage = () => localStorage) {
	const listeners = new Set<() => void>()
	const server = parse(null)
	let raw: string | null = null
	let value = server
	/** The last write failed: `value` is newer than the storage. */
	let unsaved = false

	return {
		/** What the server renders, and the browser while it hydrates. */
		server,
		/** The same object until the stored text changes, or React would render for ever. */
		get(): T {
			if (unsaved) return value
			let current: string | null = null
			try {
				current = storage().getItem(key)
			} catch {}
			if (current !== raw) {
				raw = current
				value = parse(current)
			}
			return value
		},
		/** Whether the value will be lost with the page. */
		isUnsaved: () => unsaved,
		set(next: T) {
			const text = JSON.stringify(next)
			value = next
			try {
				storage().setItem(key, text)
				raw = text
				unsaved = false
			} catch {
				unsaved = true
			}
			for (const listener of listeners) listener()
		},
		subscribe(listener: () => void) {
			// Another tab changed it. A null key: it cleared the whole storage.
			const onStorage = (event: StorageEvent) => {
				if (event.key === key || event.key === null) listener()
			}
			listeners.add(listener)
			window.addEventListener('storage', onStorage)
			return () => {
				listeners.delete(listener)
				window.removeEventListener('storage', onStorage)
			}
		}
	}
}
