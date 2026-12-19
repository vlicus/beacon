import type { SourceId } from '@lib/sources'
import type { Source } from '@scraper/ingest'
import { atsSource } from '@scraper/sources/ats'
import { himalayas } from '@scraper/sources/himalayas'

/** One adapter per id in SOURCE_IDS: the type check fails if one is missing. */
export const sources = {
	himalayas,
	ashby: atsSource('ashby'),
	greenhouse: atsSource('greenhouse'),
	smartrecruiters: atsSource('smartrecruiters'),
	teamtailor: atsSource('teamtailor'),
	workable: atsSource('workable'),
	recruitee: atsSource('recruitee'),
	lever: atsSource('lever'),
	bamboohr: atsSource('bamboohr')
} satisfies Record<SourceId, Source>
