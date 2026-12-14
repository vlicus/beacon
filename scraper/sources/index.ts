import type { SourceId } from "@lib/sources";
import type { Source } from "../ingest";
import { arbeitnow } from "./arbeitnow";
import { remotive } from "./remotive";

/** One adapter per id in SOURCE_IDS: the type check fails if one is missing. */
export const sources = { remotive, arbeitnow } satisfies Record<SourceId, Source>;
