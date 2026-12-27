'use client'

import { Toast } from '@base-ui/react/toast'
import { useTranslations } from 'next-intl'
import { Button } from '@components/ui/button'
import Icon from '@components/ui/icon'
import { toastManager } from '@lib/toasts'

/** Long enough to read it and reach its button. The time stops while the pointer or the focus is on it. */
const TIMEOUT_MS = 10_000

/** Where the messages of `showToast` appear: at the bottom of the screen, over the page. F6 takes the focus to them. */
export function Toaster() {
	return (
		<Toast.Provider toastManager={toastManager} timeout={TIMEOUT_MS}>
			<Toasts />
		</Toast.Provider>
	)
}

function Toasts() {
	const { toasts } = Toast.useToastManager()
	const t = useTranslations('Toasts')

	return (
		<Toast.Portal>
			{/* It spans the screen: only the message itself may catch a tap. Over the Sheet (z-50), which stays open when a job is opened from it:
			    there it sits above the Sheet's buttons, which can take two rows on a phone. */}
			<Toast.Viewport
				aria-label={t('label')}
				className='pointer-events-none fixed inset-x-0 bottom-0 z-60 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none in-[body:has([data-slot=sheet-footer])]:bottom-24 sm:in-[body:has([data-slot=sheet-footer])]:bottom-16'>
				{toasts.map(toast => (
					<Toast.Root
						key={toast.id}
						toast={toast}
						className='pointer-events-auto w-full max-w-md translate-x-(--toast-swipe-movement-x) translate-y-(--toast-swipe-movement-y) rounded-lg bg-popover text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 transition-[opacity,translate] duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-ending-style:opacity-0 data-starting-style:translate-y-4 data-starting-style:opacity-0 data-swiping:transition-none motion-reduce:transition-none dark:ring-foreground/20'>
						<Toast.Content className='flex items-center gap-3 p-3 pl-4'>
							<div className='grid min-w-0 flex-1 gap-0.5'>
								<Toast.Title className='font-medium text-pretty' render={<p />} />
								<Toast.Description className='line-clamp-2 text-pretty text-muted-foreground' />
							</div>
							<Toast.Action render={<Button variant='outline' className='border-input' />} />
							<Toast.Close aria-label={t('close')} render={<Button variant='ghost' size='icon-sm' className='relative after:absolute after:-inset-1.5' />}>
								<Icon icon='lucide:x' aria-hidden />
							</Toast.Close>
						</Toast.Content>
					</Toast.Root>
				))}
			</Toast.Viewport>
		</Toast.Portal>
	)
}
