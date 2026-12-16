'use client'

import { useState } from 'react'

/**
 * For a multiple select or combobox: while its popup is open the picks stay here, and `onChange` gets them
 * once, when it closes, so the job list loads once per pick and not per item. With the popup closed
 * (removing a chip, clearing) a change goes straight through. Spread the result onto the Root.
 */
export function usePickOnClose<T>(value: T[], onChange: (value: T[]) => void) {
	const [draft, setDraft] = useState<T[] | null>(null)

	return {
		value: draft ?? value,
		onValueChange(next: T[]) {
			if (draft) setDraft(next)
			else onChange(next)
		},
		onOpenChange(open: boolean) {
			// Reopened before the close finished: keep the picks not handed over yet.
			if (open) setDraft(current => current ?? value)
		},
		// After the close has rendered, so the draft read here is the latest one.
		onOpenChangeComplete(open: boolean) {
			if (open || !draft) return
			if (draft.length !== value.length || draft.some(item => !value.includes(item))) onChange(draft)
			setDraft(null)
		}
	}
}
