import { Toast, type ToastManagerAddOptions } from '@base-ui/react/toast'

/** Shown by the Toaster in the locale layout. Outside React, so any code of the browser can use it. */
export const toastManager = Toast.createToastManager()

const ID = 'feedback'

type Options = Pick<ToastManagerAddOptions<object>, 'title' | 'description' | 'actionProps' | 'timeout'>

/** Tells the reader what just happened. One at a time: the new one takes the place of the last. */
export function showToast({ title, description, actionProps, timeout }: Options) {
	// Every field, also the empty ones: Base UI merges a toast into the one with its id.
	toastManager.add({ id: ID, title, description, actionProps, timeout })
}

export function closeToast() {
	toastManager.close(ID)
}
