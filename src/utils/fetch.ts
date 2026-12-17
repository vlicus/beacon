import { ofetch } from 'ofetch'

/**
 * The browser's fetch for our own /api routes. It parses the JSON and throws a FetchError, with the
 * status, on any answer outside 2xx. It never retries: TanStack Query already retries a failed query.
 */
const $fetch = ofetch.create({ retry: 0 })

export default $fetch
