'use client'

import { useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import { Dialog } from '@components/ui/dialog'

type Props = { email?: string; signOut: (everywhere?: boolean) => Promise<void>; deleteAccount: () => Promise<void> }

/** Who is signed in, and the ways out: this browser, every device, or the whole account. */
export function AccountActions(context: Props) {
	const { email, signOut, deleteAccount } = context
	const t = useTranslations('Tracking')
	const [busy, setBusy] = useState(false)
	const [failed, setFailed] = useState(false)
	const cancel = useRef<HTMLButtonElement>(null)

	async function run(action: () => Promise<void>) {
		setBusy(true)
		setFailed(false)
		try {
			await action()
		} catch {
			setFailed(true)
		}
		setBusy(false)
	}

	const status = (
		<Render.If value={failed}>
			<p role='alert' className='text-sm text-destructive'>
				{t('accountFailed')}
			</p>
		</Render.If>
	)

	return (
		<section aria-labelledby='tracking-account' className='grid gap-3 border-t pt-6'>
			<h2 id='tracking-account' className='text-sm font-medium'>
				{t('account')}
			</h2>
			<p className='text-sm wrap-anywhere text-muted-foreground'>{t('signedInAs', { email: email ?? '' })}</p>
			<div className='flex flex-wrap gap-2'>
				<Button variant='outline' disabled={busy} focusableWhenDisabled onClick={() => run(() => signOut())}>
					{t('signOut')}
				</Button>
				<Button variant='outline' disabled={busy} focusableWhenDisabled onClick={() => run(() => signOut(true))}>
					{t('signOutAll')}
				</Button>
				<Dialog onOpenChange={() => setFailed(false)}>
					<Dialog.Trigger render={<Button variant='destructive' />}>{t('deleteAccount')}</Dialog.Trigger>
					<Dialog.Content closeLabel={t('close')} initialFocus={cancel}>
						<Dialog.Header className='pr-8'>
							<Dialog.Title>{t('deleteTitle')}</Dialog.Title>
							<Dialog.Description>{t('deleteDescription')}</Dialog.Description>
						</Dialog.Header>
						{status}
						<Dialog.Footer>
							<Dialog.Close render={<Button ref={cancel} variant='outline' />}>{t('cancel')}</Dialog.Close>
							<Button variant='destructive' disabled={busy} focusableWhenDisabled onClick={() => run(deleteAccount)}>
								{t('deleteConfirm')}
							</Button>
						</Dialog.Footer>
					</Dialog.Content>
				</Dialog>
			</div>
			{status}
		</section>
	)
}
