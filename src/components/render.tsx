'use client'

import { useState } from 'react'
import useMount from '@hooks/use-mount'
import { createContext, PropsWithChildren, use } from 'react'

type RenderValue = object | string | number | boolean | null | undefined
type RenderProps<T extends RenderValue> = PropsWithChildren<{
	value?: T
}>

type RenderContextValue = {
	value?: RenderValue
	fallback: boolean
	active: Set<RenderValue>
	set: (active: RenderValue) => void
	remove: (active: RenderValue) => void
}

const RenderContext = createContext<RenderContextValue>({
	active: new Set(),
	fallback: false,
	set: () => {},
	remove: () => {}
})

function useRender() {
	return use(RenderContext)
}

function Render<T extends RenderValue>(context: RenderProps<T>) {
	const { children, value } = context
	const [active, setActive] = useState(() => new Set<RenderValue>())

	const set = (value: RenderValue) => {
		setActive(state => {
			const next = new Set(state)
			next.add(value)
			return next
		})
	}

	const remove = (value: RenderValue) => {
		setActive(state => {
			const next = new Set(state)
			next.delete(value)
			return next
		})
	}

	const fallback = !active.has(value)
	return <RenderContext.Provider value={{ value, fallback, active, set, remove }}>{children}</RenderContext.Provider>
}

type RenderContentProps<T extends RenderValue> = PropsWithChildren<{
	value: T
	'data-slot'?: never
}>
function RenderContent<T extends RenderValue>(context: RenderContentProps<T>) {
	const { value, children, ...props } = context
	const { fallback, ...store } = useRender()

	useMount(() => {
		store.set(value)
		return () => store.remove(value)
	})

	if (props['data-slot'] === value) return children
	if (!fallback && store.value === value) return children
}

function RenderIf(context: PropsWithChildren<{ value?: RenderValue }>) {
	const { children } = context
	let { value } = useRender()
	if ('value' in context) value = context.value
	if (value) return children
}

function RenderElse(context: PropsWithChildren<{ value?: RenderValue }>) {
	const { children } = context
	let { value } = useRender()
	if ('value' in context) value = context.value
	if (!value) return children
}

function RenderFallback(context: PropsWithChildren) {
	const { children } = context
	const { fallback } = useRender()
	if (fallback) return children
	return null
}

// Also by name, for Server Components: they can't dot into a client module, so Render.If fails there.
export { RenderIf, RenderElse }

export default Object.assign(Render, {
	Content: RenderContent,
	Fallback: RenderFallback,
	If: RenderIf,
	Else: RenderElse
})
