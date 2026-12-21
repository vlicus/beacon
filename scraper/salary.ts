import { PG_INT_MAX } from '@lib/schemas/job'

// Salaries are stored yearly in the job's own currency, which is what the reader sees. salary_eur only
// serves the "at least X €/year" filter, so a USD or GBP job can be compared with it.

/** ECB euro reference rates of 2026-12-14 (units per 1 EUR). Update by hand from eurofxref-daily.xml. */
const ECB_UNITS_PER_EUR: Record<string, number> = {
	USD: 1.0754,
	JPY: 174.07,
	CZK: 24.515,
	DKK: 7.4754,
	GBP: 0.83538,
	HUF: 368.15,
	PLN: 4.4663,
	RON: 5.3487,
	SEK: 11.2915,
	CHF: 0.9306,
	ISK: 136.8,
	NOK: 10.7695,
	TRY: 55.0944,
	AUD: 1.6583,
	BRL: 6.2002,
	CAD: 1.5507,
	CNY: 7.1966,
	HKD: 8.4236,
	IDR: 19806.18,
	ILS: 3.5726,
	INR: 99.145,
	KRW: 1425.31,
	MXN: 21.4352,
	MYR: 4.4887,
	NZD: 2.0043,
	PHP: 68.947,
	SGD: 1.3968,
	THB: 36.628,
	ZAR: 18.8983
}

/**
 * Latin American currencies the ECB does not quote (units per 1 EUR), from open.er-api.com/v6/latest/EUR on
 * 2026-12-21. Its USD and MXN were within 1 % of the ECB's. Update by hand with the ECB table.
 */
const OTHER_UNITS_PER_EUR: Record<string, number> = {
	ARS: 1733.78,
	CLP: 1085.34,
	COP: 3696.5,
	CRC: 473.59,
	GTQ: 8.1979,
	PEN: 3.7177
}

/** Euros per unit of each currency. */
export const EUR_PER: Record<string, number> = {
	EUR: 1,
	...Object.fromEntries(
		Object.entries({ ...ECB_UNITS_PER_EUR, ...OTHER_UNITS_PER_EUR }).map(([code, units]) => [code, 1 / units])
	)
}

const PER_YEAR: Record<string, number> = {
	annual: 1,
	yearly: 1,
	year: 1,
	monthly: 12,
	month: 12,
	weekly: 52,
	week: 52,
	daily: 260,
	day: 260,
	hourly: 2080,
	hour: 2080
}

const NO_SALARY = { salary_min: null, salary_max: null, salary_currency: null, salary_eur: null }

export function normalizeSalary(min: number | null, max: number | null, currency: string | null, period: string | null) {
	const factor = PER_YEAR[period?.toLowerCase() ?? '']
	// Some sources send 0 for "not given".
	const bounds = [min, max].filter((n): n is number => n !== null && n > 0)
	if (!currency || !factor || bounds.length === 0) return NO_SALARY

	const salary_min = Math.round(Math.min(...bounds) * factor)
	const salary_max = Math.round(Math.max(...bounds) * factor)
	const code = currency.toUpperCase()
	let salary_eur = null
	if (code in EUR_PER) salary_eur = Math.round(salary_max * EUR_PER[code])
	// No real salary is that large (a mislabeled period, most likely), and the job is still worth keeping.
	if (Math.max(salary_max, salary_eur ?? 0) > PG_INT_MAX) return NO_SALARY
	return { salary_min, salary_max, salary_currency: code, salary_eur }
}
