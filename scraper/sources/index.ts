import type { SourceId } from '@lib/sources'
import type { Source } from '@scraper/ingest'
import { himalayas } from '@scraper/sources/himalayas'

/** One adapter per id in SOURCE_IDS: the type check fails if one is missing. */
export const sources = { himalayas } satisfies Record<SourceId, Source>
