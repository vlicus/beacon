import { toText } from '@scraper/ingest'
import type { BoardJob } from '@scraper/ats/board'
import { isTechTitle, placeOf, workModeOf } from '@scraper/ats/rules'

/**
 * A job Beacon lists: a tech title, open to Spain. The work mode comes from the system's field first, then the
 * title and places, then the description. The weekly discovery counts these; the ingest keeps them.
 */
export function isEligible(job: BoardJob) {
	if (!isTechTitle(job.title)) return false
	let description = ''
	if (job.description) description = toText(job.description)
	const workMode = workModeOf({ structured: job.workMode, title: job.title, places: job.places, description })
	return placeOf(job.places, workMode).openToSpain
}
