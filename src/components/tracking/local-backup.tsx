'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { Popover } from '@components/ui/popover'
import { restoreTracked, useLocalTracking } from '@hooks/use-local-tracking'
import { ACCOUNTS } from '@lib/accounts'
import { jobsWithStatus, readBackup } from '@lib/tracking'

/** localStorage holds about 5 MB, so a larger file is not a backup: do not load a video into memory to find out. */
const MAX_BYTES = 10_000_000

type Restored = { added: number; updated: number; unreadable: number }

/** Without accounts the tracking lives in this browser only: a file to keep it safe, or to take it to another device. */
export function LocalBackup() {
	const { jobs, failed } = useLocalTracking()
	const t = useTranslations('Tracking')
	const fileInput = useRef<HTMLInputElement>(null)
	const [restored, setRestored] = useState<Restored>()
	const [invalid, setInvalid] = useState(false)

	function download() {
		const url = URL.createObjectURL(new Blob([JSON.stringify(jobs, null, 2)], { type: 'application/json' }))
		const link = document.createElement('a')
		link.href = url
		// Swedish dates are written 2026-12-25, in the reader's time zone.
		link.download = `${t('backupFile')}-${new Date().toLocaleDateString('sv')}.json`
		link.click()
		// Not at once: some browsers read the file after the click.
		setTimeout(() => URL.revokeObjectURL(url), 60_000)
	}

	async function restore(event: ChangeEvent<HTMLInputElement>) {
		const input = event.currentTarget
		const file = input.files?.[0]
		if (!file) return

		reset()
		let backup
		// A file can vanish or be denied between the pick and the read.
		if (file.size <= MAX_BYTES) backup = readBackup(await file.text().catch(() => ''))
		// So picking the same file again counts as a change.
		input.value = ''

		if (!backup) {
			setInvalid(true)
			return
		}
		setRestored({ ...restoreTracked(backup.jobs), unreadable: backup.unreadable })
	}

	const counts = {
		opened: jobsWithStatus(jobs, 'OPENED').length,
		applied: jobsWithStatus(jobs, 'APPLIED').length,
		archived: jobsWithStatus(jobs, 'ARCHIVED').length
	}

	let summary
	if (restored) summary = t('backupRestored', { added: restored.added, updated: restored.updated })
	if (restored?.added === 0 && restored.updated === 0) summary = t('backupNothingNew')

	function reset() {
		setRestored(undefined)
		setInvalid(false)
	}

	if (ACCOUNTS) return null
	return (
		<Popover
			onOpenChange={open => {
				// The result of the last time is old news.
				if (open) reset()
			}}>
			<Popover.Trigger render={<Button variant='outline' className='border-input' />}>
				<Icon icon='lucide:download' aria-hidden />
				{t('backup')}
			</Popover.Trigger>
			<Popover.Content align='end' collisionPadding={16} className='max-h-(--available-height) w-88 gap-3 overflow-y-auto p-4'>
				<Popover.Title>{t('backupTitle')}</Popover.Title>
				{/* The button sits by the title of one list: say that the copy holds the three. */}
				<Popover.Description render={<div />} className='grid gap-3 text-pretty'>
					<div>
						<p>{t('backupScope')}</p>
						<Render.If value={jobs.length > 0}>
							<p className='font-medium text-foreground tabular-nums'>{t('backupCounts', counts)}</p>
						</Render.If>
					</div>
					<p>{t('localNote')}</p>
				</Popover.Description>
				<div>
					<div className='flex flex-wrap gap-2'>
						<Render.If value={jobs.length > 0}>
							<Button variant='outline' className='border-input' onClick={download}>
								<Icon icon='lucide:download' aria-hidden />
								{t('backupDownload')}
							</Button>
						</Render.If>
						<Button variant='outline' className='border-input' onClick={() => fileInput.current?.click()}>
							<Icon icon='lucide:upload' aria-hidden />
							{t('backupRestore')}
						</Button>
						{/* Inside the panel: a click on it from outside would close the panel, and the result with it. */}
						<input ref={fileInput} type='file' accept='.json,application/json' hidden onChange={restore} />
					</div>
					<div role='status' className='text-pretty not-empty:mt-3'>
						<Render.If value={invalid}>
							<p className='text-destructive'>{t('backupInvalid')}</p>
						</Render.If>
						{/* The board says it too, but this panel can cover it. */}
						<Render.If value={failed && restored}>
							<p className='text-destructive'>{t('localFailed')}</p>
						</Render.If>
						<Render.If value={!failed && summary}>
							<p>{summary}</p>
						</Render.If>
						<Render.If value={restored?.unreadable}>
							<p>{t('backupUnreadable', { count: restored?.unreadable ?? 0 })}</p>
						</Render.If>
					</div>
				</div>
			</Popover.Content>
		</Popover>
	)
}
