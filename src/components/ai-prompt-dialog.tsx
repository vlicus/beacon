'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CopyIcon } from 'lucide-react'
import { Button } from '@components/ui/button'
import { Dialog } from '@components/ui/dialog'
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
				{/* Focusable so the keyboard can scroll it; a named region, since a bare <pre> can't take a name. */}
				<pre
					role='region'
					tabIndex={0}
					aria-label={t('promptLabel')}
					// Ctrl+A in a <pre> selects the whole page behind the dialog: keep it to the prompt.
					onKeyDown={event => {
						if (event.key.toLowerCase() !== 'a' || !(event.ctrlKey || event.metaKey)) return
						event.preventDefault()
						window.getSelection()?.selectAllChildren(event.currentTarget)
					}}
					className='max-h-[50vh] overflow-y-auto rounded-lg border bg-muted/50 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
					{text}
				</pre>
				<Dialog.Footer className='sm:items-center'>
					<p role='status' className='text-sm text-muted-foreground sm:mr-auto'>
						{status}
					</p>
					<Button onClick={copyText}>
						<CopyIcon aria-hidden />
						{t('copy')}
					</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog>
	)
}
