import { useId } from 'react'
import { RenderIf } from '@components/render'
import cn from '@utils/cn'

interface BeaconLogoProps {
	variant?: 'icon' | 'full'
	className?: string
	monochrome?: boolean
	/** The lamp casts a sweeping beam to the right. Its parent must clip it (overflow-hidden) and be a stacking context (isolate). */
	beam?: boolean
}

export function BeaconLogo(context: BeaconLogoProps) {
	const { className = 'h-8 w-auto', monochrome = false, variant = 'full', beam = false } = context
	// Unique per instance: fixed ids collide when the logo renders twice, and a hidden copy breaks the visible one's gradient.
	const id = useId()
	const bodyGradient = `beacon-body-${id}`
	const beamGradient = `beacon-beam-${id}`
	let paint = `url(#${bodyGradient})`
	let beamPaint = `url(#${beamGradient})`
	let beamOpacity = 1
	if (monochrome) {
		paint = 'currentColor'
		beamPaint = 'currentColor'
		beamOpacity = 0.25
	}
	return (
		<div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
			{/* The icon's box: the beam (globals.css) is placed in percentages of it, so it starts at the lamp at any size. */}
			<span className={cn('relative flex h-full shrink-0', { 'beacon-beam': beam })}>
				<svg viewBox='0 0 120 120' fill='none' className='h-full w-auto shrink-0' aria-hidden='true'>
					<defs>
						<linearGradient id={bodyGradient} x1='20' y1='100' x2='100' y2='20' gradientUnits='userSpaceOnUse'>
							<stop offset='0%' stopColor='#1D4ED8' />
							<stop offset='55%' stopColor='#0284C7' />
							<stop offset='100%' stopColor='#06B6D4' />
						</linearGradient>
						<linearGradient id={beamGradient} x1='60' y1='42' x2='96' y2='42' gradientUnits='userSpaceOnUse'>
							<stop offset='0%' stopColor='#0284C7' stopOpacity='0.85' />
							<stop offset='100%' stopColor='#06B6D4' stopOpacity='0.1' />
						</linearGradient>
					</defs>

					<polygon points='60,41 94,26 94,58 60,43' fill={beamPaint} fillOpacity={beamOpacity} />
					<Lighthouse paint={paint} />
				</svg>
			</span>

			{/* Stencil capitals, larger than the page's h1: the name leads the header. Below 360 px it shrinks so the header row fits at 320 px. */}
			<RenderIf value={variant === 'full'}>
				<span className='font-wordmark text-[1.5625rem] leading-none font-bold tracking-wider text-slate-900 max-[22.5rem]:text-[1.375rem] sm:text-[1.9375rem] dark:text-white'>
					BEACON
				</span>
			</RenderIf>
		</div>
	)
}

/** The logo's lighthouse and its signal, without the beam, in the logo's 120 × 120 box. The lost lighthouse is this same drawing. */
export function Lighthouse(context: { paint: string }) {
	const { paint } = context
	return (
		<>
			<path d='M40 31C36.5 34.5 34.5 38.2 34.5 42C34.5 45.8 36.5 49.5 40 53' stroke={paint} strokeWidth='3.5' strokeLinecap='round' />
			<path d='M32 24C26.5 29.5 23.5 35.5 23.5 42C23.5 48.5 26.5 54.5 32 60' stroke={paint} strokeWidth='3.5' strokeLinecap='round' />
			<path d='M88 30C91.5 33.8 93.5 37.8 93.5 42C93.5 46.2 91.5 50.2 88 54' stroke={paint} strokeWidth='3.5' strokeLinecap='round' />
			<path d='M96 23C101.5 28.8 104.5 35.2 104.5 42C104.5 48.8 101.5 55.2 96 61' stroke={paint} strokeWidth='3.5' strokeLinecap='round' />
			<path d='M36 102H84' stroke={paint} strokeWidth='5' strokeLinecap='round' />
			<path
				fillRule='evenodd'
				clipRule='evenodd'
				d='M49 56H71L77 102H65V92C65 89.2386 62.7614 87 60 87C57.2386 87 55 89.2386 55 92V102H43L49 56ZM52 67L68 62L70 76L50 82L52 67Z'
				fill={paint}
			/>
			<path d='M58 73C58 71.8954 58.8954 71 60 71C61.1046 71 62 71.8954 62 73V76H58V73Z' fill={paint} />
			<rect x='46' y='51' width='28' height='5' rx='2.5' fill={paint} />
			<path d='M51 35H54V51H51V35ZM66 35H69V51H66V35Z' fill={paint} />
			<path d='M48 35C48 28.3726 53.3726 23 60 23C66.6274 23 72 28.3726 72 35H48Z' fill={paint} />
			<rect x='46' y='33' width='28' height='3' rx='1.5' fill={paint} />
			<path d='M60 15V23' stroke={paint} strokeWidth='3.5' strokeLinecap='round' />
		</>
	)
}
