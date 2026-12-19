import { toText } from '@scraper/ingest'
import type { BoardJob } from '@scraper/ats/board'
import { isTechTitle, placeOf, workModeOf, type Placement, type WorkMode } from '@scraper/ats/rules'

/** What assessJob works out on the way: the ingest stores it as is. */
export type Assessment = { description: string; workMode: WorkMode; placement: Placement }

/**
 * A job Beacon lists: a tech title, open to Spain. The work mode comes from the system's field first, then the
 * title and places, then the description. Null when the job is not one.
 */
export function assessJob(job: BoardJob): Assessment | null {
	// The title first: the weekly discovery reads 25,000 boards, and most jobs stop here without parsing HTML.
	if (!isTechTitle(job.title)) return null
	let description = ''
	if (job.description) description = toText(job.description)
	const workMode = workModeOf({ structured: job.workMode, title: job.title, places: job.places, description })
	const placement = placeOf(job.places, workMode)
	if (!placement.openToSpain) return null
	return { description, workMode, placement }
}

/** The weekly discovery counts these; the ingest keeps them. */
export function isEligible(job: BoardJob) {
	return assessJob(job) !== null
}
