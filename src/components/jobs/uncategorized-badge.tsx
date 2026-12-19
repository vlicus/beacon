'use client'

import { useFormatter, useTranslations } from 'next-intl'
import Badge from '@components/ui/badge'
import Icon from '@components/ui/icon'
import { Popover } from '@components/ui/popover'
import { SOURCES, type SourceId } from '@lib/sources'

type Props = { source: SourceId }

/**
 * The badge of a job its source gave no category, which says why it is listed anyway. A popover that also opens on
 * hover, not a tooltip, so touch and screen-reader users can open it too (tap, Enter or Space).
 */
export function UncategorizedBadge(context: Props) {
	const { source } = context
	const t = useTranslations('Jobs')
	const format = useFormatter()
	const { label, techCategories } = SOURCES[source]
	// Only a source with categories lists jobs without one.
	if (!techCategories) return null
	return (
		<Popover>
			<Badge
				variant='secondary'
				className='cursor-pointer outline-none hover:bg-secondary/80 data-popup-open:bg-secondary/80'
				render={<Popover.Trigger openOnHover />}>
				{t('uncategorized')}
				<Icon icon='lucide:info' aria-hidden data-icon='inline-end' />
			</Badge>
			<Popover.Content>
				<Popover.Title>{t('uncategorized')}</Popover.Title>
				<Popover.Description>{t('uncategorizedHint', { source: label, categories: format.list(techCategories, { type: 'disjunction' }) })}</Popover.Description>
			</Popover.Content>
		</Popover>
	)
}
