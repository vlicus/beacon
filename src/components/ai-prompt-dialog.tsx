'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import { Dialog } from '@components/ui/dialog'
import Icon from '@components/ui/icon'
import { Textarea } from '@components/ui/textarea'
import { aiPromptValues } from '@lib/ai-prompt'

type CopyState = 'IDLE' | 'COPIED' | 'FAILED'

/** Shows the text for the reader's AI before they copy it, so they know exactly what they paste. */
export function AiPromptDialog() {
	const t = useTranslations('AiPage')
	const [text, setText] = useState('')
	const [copy, setCopy] = useState<CopyState>('IDLE')

	function onOpenChange(open: boolean) {
		// Built on open: the origin is only known in the browser (localhost, a preview or production).
		if (open) setText(t('prompt', aiPromptValues(window.location.origin)))
		setCopy('IDLE')
	}

	async function copyText() {
		try {
			await navigator.clipboard.writeText(text)
			setCopy('COPIED')
		} catch {
			setCopy('FAILED')
		}
	}

	let status = ''
	if (copy === 'COPIED') status = t('copied')
	if (copy === 'FAILED') status = t('copyFailed')

	return (
		<Dialog onOpenChange={onOpenChange}>
			<Dialog.Trigger render={<Button />}>{t('showPrompt')}</Dialog.Trigger>
			{/* Rows: header, prompt, footer. The prompt takes what the viewport leaves and is the only part that scrolls. */}
			<Dialog.Content closeLabel={t('close')} className='max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl'>
				<Dialog.Header className='pr-8'>
					<Dialog.Title>{t('dialogTitle')}</Dialog.Title>
					<Dialog.Description>{t('dialogDescription')}</Dialog.Description>
				</Dialog.Header>
				{/* A read-only field, so Ctrl+A and the phone's "Select all" take only the prompt, not the page behind. */}
				<Textarea
					readOnly
					value={text}
					aria-label={t('promptLabel')}
					// The height where field-sizing isn't supported.
					rows={12}
					className='max-h-[50vh] resize-none border-border bg-muted/50 p-4 leading-relaxed dark:bg-muted/50'
				/>
				<Dialog.Footer className='sm:items-center'>
					<p role='status' className='text-sm text-muted-foreground sm:mr-auto'>
						{status}
					</p>
					<Button onClick={copyText}>
						<Icon icon='lucide:copy' aria-hidden />
						{t('copy')}
					</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog>
	)
}
