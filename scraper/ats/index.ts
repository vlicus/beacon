import { ashby } from './ashby'
import type { AtsId, BoardReader } from './board'
import { bamboohr } from './bamboohr'
import { greenhouse } from './greenhouse'
import { lever } from './lever'
import { recruitee } from './recruitee'
import { smartrecruiters } from './smartrecruiters'
import { teamtailor } from './teamtailor'
import { workable } from './workable'

/** The reader of each company job board system. */
export const READERS: Record<AtsId, BoardReader> = { ashby, greenhouse, smartrecruiters, teamtailor, workable, recruitee, lever, bamboohr }
