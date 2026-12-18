import { ashby } from '@scraper/ats/ashby'
import type { AtsId, BoardReader } from '@scraper/ats/board'
import { bamboohr } from '@scraper/ats/bamboohr'
import { greenhouse } from '@scraper/ats/greenhouse'
import { lever } from '@scraper/ats/lever'
import { recruitee } from '@scraper/ats/recruitee'
import { smartrecruiters } from '@scraper/ats/smartrecruiters'
import { teamtailor } from '@scraper/ats/teamtailor'
import { workable } from '@scraper/ats/workable'

/** The reader of each company job board system. */
export const READERS: Record<AtsId, BoardReader> = { ashby, greenhouse, smartrecruiters, teamtailor, workable, recruitee, lever, bamboohr }
