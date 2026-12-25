'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import Render from '@components/render'
import { Button } from '@components/ui/button'
import { Popover } from '@components/ui/popover'
import { useInBrowser } from '@hooks/use-in-browser'
import { useTracking } from '@hooks/use-tracking'
import { nextStep, shouldOffer, tourAnswered, TOUR_STEPS, type TourStep } from '@lib/tour'

import type { JobFilters } from '@models/jobs'

/** The URL parameter that starts the tour: the footer's link carries it from any page. */
const TOUR_PARAM = 'tour'

/** The step's element. Next keeps the page just left in the DOM, hidden, so the first match may not be the one on screen. */
function findTarget(step: TourStep) {
	const matches = [...document.querySelectorAll<HTMLElement>(`[data-tour='${step}']`)]
	return matches.find(element => element.getClientRects().length > 0)
}

/** Base UI resolves an anchor given as a function only once, so each step hands it a new object. */
function anchorOf(step: TourStep) {
	return {
		getBoundingClientRect: () => findTarget(step)?.getBoundingClientRect() ?? new DOMRect(),
		// What makes the popover follow the page as it scrolls.
		get contextElement() {
			return findTarget(step)
		}
	}
}

const isShown = (step: TourStep) => findTarget(step) !== undefined

type Props = {
	filters: JobFilters
	/** Takes the focus when the tour ends, so it needs tabIndex={-1}. */
	returnFocus: RefObject<HTMLElement | null>
}

/** The offer a new reader gets, and the tour itself: a popover that moves from one part of the home page to the next. */
export function ProductTour(context: Props) {
	const { filters, returnFocus } = context
	const answered = useSyncExternalStore(tourAnswered.subscribe, tourAnswered.get, () => tourAnswered.server)
	const inBrowser = useInBrowser()
	const tracking = useTracking()
	const [step, setStep] = useState<TourStep>()

	// Read once per appearance: picking a filter during the tour rewrites the URL without the parameter, and the tour goes on.
	const requested = useSearchParams().has(TOUR_PARAM)
	const [wasRequested, setWasRequested] = useState(false)
	if (requested !== wasRequested) {
		setWasRequested(requested)
		if (requested) setStep(TOUR_STEPS[0])
	}

	function start() {
		tourAnswered.set(true)
		setStep(nextStep(undefined, 1, isShown))
	}

	function end() {
		tourAnswered.set(true)
		setStep(undefined)
		// The box itself, not its first field: on a phone that would open the keyboard.
		returnFocus.current?.focus({ preventScroll: true })
		const url = new URL(window.location.href)
		if (!url.searchParams.has(TOUR_PARAM)) return
		url.searchParams.delete(TOUR_PARAM)
		// As toQueryString writes it: the commas stay readable.
		window.history.replaceState(null, '', url.toString().replaceAll('%2C', ','))
	}

	function go(direction: 1 | -1) {
		if (!step) return
		const next = nextStep(step, direction, isShown)
		if (next) setStep(next)
		else end()
	}

	const isOffered = inBrowser && !step && shouldOffer({ answered, tracked: tracking.marked.size, filters })

	return (
		<>
			<Render.If value={isOffered}>
				<TourOffer onStart={start} onDecline={end} />
			</Render.If>
			<Render.If value={step}>
				{/* The fallback is only for the type: without a step nothing renders. */}
				<TourPopover step={step ?? TOUR_STEPS[0]} onGo={go} onEnd={end} />
			</Render.If>
		</>
	)
}

/** Above the floating footer, and never in the way: it takes no focus and moves nothing. */
function TourOffer(context: { onStart: () => void; onDecline: () => void }) {
	const { onStart, onDecline } = context
	const t = useTranslations('Tour')
	return (
		<section
			aria-labelledby='tour-offer'
			className='fixed right-4 bottom-28 z-30 grid w-80 max-w-[calc(100vw-2rem)] gap-3 rounded-lg bg-popover p-4 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 sm:right-6 sm:bottom-20'>
			<div className='grid gap-1'>
				<h2 id='tour-offer' className='font-medium'>
					{t('offerTitle')}
				</h2>
				<p className='text-muted-foreground'>{t('offerText')}</p>
			</div>
			<div className='flex gap-2'>
				<Button onClick={onStart}>{t('start')}</Button>
				<Button variant='outline' onClick={onDecline}>
					{t('decline')}
				</Button>
			</div>
		</section>
	)
}

type PopoverProps = { step: TourStep; onGo: (direction: 1 | -1) => void; onEnd: () => void }

function TourPopover(context: PopoverProps) {
	const { step, onGo, onEnd } = context
	const t = useTranslations('Tour')
	const next = useRef<HTMLButtonElement>(null)
	const anchor = useMemo(() => anchorOf(step), [step])
	const isFirst = step === TOUR_STEPS[0]
	let nextLabel = t('next')
	if (step === TOUR_STEPS[TOUR_STEPS.length - 1]) nextLabel = t('finish')

	useEffect(() => {
		const target = findTarget(step)
		if (!target) return
		let behavior: ScrollBehavior = 'smooth'
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'instant'
		target.scrollIntoView({ block: 'center', behavior })
		target.dataset.tourActive = ''
		// "Atrás" goes away on the first step: the focus never stays on a button that may.
		next.current?.focus({ preventScroll: true })
		return () => {
			delete target.dataset.tourActive
		}
	}, [step])

	return (
		<Popover
			open
			// Only its buttons and Escape end it: the reader can try what it points at.
			onOpenChange={(open, details) => {
				if (open || details.reason !== 'escape-key') return
				// Step 2 invites to open a job: with its sheet open, Escape belongs to the sheet.
				if (document.querySelector('[data-slot=sheet-content]')) {
					details.cancel()
					details.allowPropagation()
					return
				}
				onEnd()
			}}>
			<Popover.Content
				anchor={anchor}
				sideOffset={12}
				collisionPadding={16}
				initialFocus={next}
				finalFocus={false}
				data-tour-popover=''
				className='max-h-(--available-height) w-88 gap-3 overflow-y-auto p-4'>
				<div aria-live='polite' className='grid gap-2'>
					<p className='text-xs text-muted-foreground tabular-nums'>{t('progress', { step: TOUR_STEPS.indexOf(step) + 1, total: TOUR_STEPS.length })}</p>
					<Popover.Title className='text-base'>{t(`steps.${step}.title`)}</Popover.Title>
					<Popover.Description>{t(`steps.${step}.text`)}</Popover.Description>
					<Render.If value={step === 'TABS'}>
						<TabRows />
					</Render.If>
					<Render.If value={step === 'STATUS'}>
						<StatusRows />
					</Render.If>
				</div>
				<div className='flex flex-wrap gap-2'>
					<Button variant='ghost' className='mr-auto' onClick={onEnd}>
						{t('skip')}
					</Button>
					<Render.If value={!isFirst}>
						<Button variant='outline' onClick={() => onGo(-1)}>
							{t('back')}
						</Button>
					</Render.If>
					<Button ref={next} onClick={() => onGo(1)}>
						{nextLabel}
					</Button>
				</div>
			</Popover.Content>
		</Popover>
	)
}

/** What each tab holds. */
function TabRows() {
	const t = useTranslations('Tour')
	const tTracking = useTranslations('Tracking')
	return (
		<Rows
			items={[
				{ name: tTracking('tabJobs'), text: t('tabs.JOBS') },
				{ name: tTracking('tabTracking'), text: t('tabs.OPENED') },
				{ name: tTracking('groups.APPLIED'), text: t('tabs.APPLIED') },
				{ name: tTracking('groups.ARCHIVED'), text: t('tabs.ARCHIVED') }
			]}
		/>
	)
}

/** What each button of a tracked job does, in the words of the buttons themselves. */
function StatusRows() {
	const t = useTranslations('Tracking')
	const actions = ['APPLIED', 'ARCHIVED', 'OPENED', 'REMOVE'] as const
	return <Rows items={actions.map(action => ({ name: t(`actions.${action}`), text: t(`tips.${action}`) }))} />
}

function Rows(context: { items: { name: string; text: string }[] }) {
	const { items } = context
	return (
		<dl className='grid grid-cols-[auto_1fr] gap-x-3 gap-y-2'>
			{items.map(item => (
				<div key={item.name} className='col-span-2 grid grid-cols-subgrid'>
					<dt className='font-medium'>{item.name}</dt>
					<dd className='text-muted-foreground'>{item.text}</dd>
				</div>
			))}
		</dl>
	)
}
