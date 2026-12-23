import { createStore } from '@lib/browser-store'
import Jobs, { type JobFilters } from '@models/jobs'

/** What the tour points at, in order: each is the `data-tour` of an element on the home page. */
export const TOUR_STEPS = ['FILTERS', 'JOB', 'TABS', 'STATUS', 'AI'] as const

export type TourStep = (typeof TOUR_STEPS)[number]

/** The next step that has something to point at, or undefined past either end. From undefined, the first one. */
export function nextStep(from: TourStep | undefined, direction: 1 | -1, isShown: (step: TourStep) => boolean) {
	let index = -1
	if (from) index = TOUR_STEPS.indexOf(from)
	do index += direction
	while (TOUR_STEPS[index] && !isShown(TOUR_STEPS[index]))
	return TOUR_STEPS[index] as TourStep | undefined
}

export const parseAnswered = (raw: string | null) => raw === 'true'

/** Whether this browser's reader already took the tour or turned it down. */
export const tourAnswered = createStore('beacon:tour', parseAnswered)

type Reader = { answered: boolean; tracked: number; filters: JobFilters }

/** Only a new reader is offered the tour, and not over a shared search. The country does not count: the proxy adds it. */
export function shouldOffer({ answered, tracked, filters }: Reader) {
	return !answered && tracked === 0 && Jobs.toQuery({ ...filters, country: undefined }) === ''
}
