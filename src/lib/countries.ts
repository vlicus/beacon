/**
 * The countries Beacon shows remote jobs for besides Spain, as ISO 3166-1 alpha-2 codes: Latin America's
 * Spanish-speaking countries. Brazil is left out, since its jobs are in Portuguese.
 */
export const LATIN_AMERICA = ['AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'SV', 'GT', 'HN', 'MX', 'NI', 'PA', 'PY', 'PE', 'UY', 'VE'] as const

export type LatinAmericaId = (typeof LATIN_AMERICA)[number]

/** The country the reader picked in the filter, ES included. Only a choice of theirs writes it, never their IP. */
export const COUNTRY_COOKIE = 'BEACON_COUNTRY'

export function isLatinAmerica(code: string | null | undefined): code is LatinAmericaId {
	return (LATIN_AMERICA as readonly (string | null | undefined)[]).includes(code)
}

/**
 * The country the home page opens on when its URL names none: the reader's choice if there is one, else their IP's
 * country. Null is Spain, also for a cookie that names no Latin American country.
 */
export function homeCountry(cookie: string | undefined, ipCountry: string | null): LatinAmericaId | null {
	let country = ipCountry
	if (cookie !== undefined) country = cookie
	if (isLatinAmerica(country)) return country
	return null
}

/** The country filter's options in the reader's language, all by name. Spain is the one without an id: no country in the URL. */
export function countryOptions(locale: string): { id: LatinAmericaId | null; label: string }[] {
	const names = new Intl.DisplayNames([locale], { type: 'region' })
	const latinAmerica = LATIN_AMERICA.map(id => ({ id, label: names.of(id) ?? id }))
	return [{ id: null, label: names.of('ES') ?? 'ES' }, ...latinAmerica].sort((a, b) => a.label.localeCompare(b.label, locale))
}
