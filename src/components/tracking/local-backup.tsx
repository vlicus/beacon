'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { restoreTracked } from '@hooks/use-local-tracking'
import { readBackup } from '@lib/tracking'

import type { TrackedJob } from '@lib/schemas/tracking'

/** localStorage holds about 5 MB, so a larger file is not a backup: do not load a video into memory to find out. */
const MAX_BYTES = 10_000_000

type Props = {
	jobs: TrackedJob[]
	/** This browser could not save the last change: the board already says so. */
	failed: boolean
}

type Restored = { added: number; updated: number; unreadable: number }

/** Without accounts the tracking lives in this browser only: a file to keep it safe, or to take it to another device. */
export function LocalBackup(context: Props) {
	const { jobs, failed } = context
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

		setRestored(undefined)
		setInvalid(false)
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

	let summary
	if (restored) summary = t('backupRestored', { added: restored.added, updated: restored.updated })
	if (restored?.added === 0 && restored.updated === 0) summary = t('backupNothingNew')

	return (
		<div className='grid gap-3'>
			<p className='max-w-2xl text-sm text-pretty text-muted-foreground'>{t('localNote')}</p>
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
				<input ref={fileInput} type='file' accept='.json,application/json' hidden onChange={restore} />
			</div>
			<div role='status' className='text-sm text-pretty'>
				<Render.If value={invalid}>
					<p className='text-destructive'>{t('backupInvalid')}</p>
				</Render.If>
				<Render.If value={!failed && summary}>
					<p>{summary}</p>
				</Render.If>
				<Render.If value={restored?.unreadable}>
					<p>{t('backupUnreadable', { count: restored?.unreadable ?? 0 })}</p>
				</Render.If>
			</div>
		</div>
	)
}
