import { LATIN_AMERICA } from '@lib/countries'
import { PROVINCE_IDS } from '@lib/provinces'
import { LEVELS, WORK_MODES } from '@lib/schemas/job'
import { TECH_IDS } from '@lib/technologies'

/** The values the AiPage.prompt message needs: the page to link to and the only ids and values the AI may use. */
export function aiPromptValues(origin: string) {
	// No locale in the link: the reader's browser keeps their language in a cookie.
	return {
		baseUrl: `${origin}/`,
		techIds: TECH_IDS.join(', '),
		levels: LEVELS.join(', '),
		modes: WORK_MODES.join(', '),
		provinceIds: PROVINCE_IDS.join(', '),
		countryIds: LATIN_AMERICA.join(', ')
	}
}
