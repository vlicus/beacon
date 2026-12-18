import { BoardNotFoundError, type BoardClient } from '@scraper/ats/board'

/**
 * For tests: a BoardClient that answers each URL with its body and records every URL asked for. A URL it has no
 * body for is a board that is gone. `finalUrls` gives the URL a request ends at after a redirect.
 */
export function fakeClient(bodies: Record<string, string>, finalUrls: Record<string, string> = {}) {
	const requested: string[] = []
	const client: BoardClient & { requested: string[] } = {
		requested,
		async get(url) {
			requested.push(url)
			if (!(url in bodies)) throw new BoardNotFoundError(url)
			return { text: bodies[url], url: finalUrls[url] ?? url }
		}
	}
	return client
}
