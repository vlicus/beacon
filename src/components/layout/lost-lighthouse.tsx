import { useId } from 'react'
import { Lighthouse } from '@components/layout/beacon-logo'
import cn from '@utils/cn'

/** The logo's lighthouse searching both sides and finding nothing: its eyes follow the light. Moves in globals.css. */
export function LostLighthouse(context: { className?: string }) {
	const { className } = context
	const id = useId()
	const body = `lost-body-${id}`
	const beam = `lost-beam-${id}`
	return (
		<svg viewBox='-60 -22 240 128' fill='none' aria-hidden='true' className={cn('h-auto w-full max-w-md', className)}>
			<defs>
				<linearGradient id={body} x1='20' y1='100' x2='100' y2='20' gradientUnits='userSpaceOnUse'>
					<stop offset='0%' stopColor='#1D4ED8' />
					<stop offset='55%' stopColor='#0284C7' />
					<stop offset='100%' stopColor='#06B6D4' />
				</linearGradient>
				<linearGradient id={beam} x1='60' y1='43' x2='176' y2='43' gradientUnits='userSpaceOnUse'>
					<stop offset='0%' stopColor='#06B6D4' stopOpacity='0.6' />
					<stop offset='100%' stopColor='#06B6D4' stopOpacity='0' />
				</linearGradient>
			</defs>

			<polygon className='lost-beam' points='60,41 176,14 176,82 60,45' fill={`url(#${beam})`} />
			<Lighthouse paint={`url(#${body})`} />
			<g className='lost-eyes fill-foreground'>
				<circle cx='57.4' cy='43' r='1.9' />
				<circle cx='62.6' cy='43' r='1.9' />
			</g>
			<g className='fill-primary font-display font-bold' textAnchor='middle'>
				<text x='60' y='8' fontSize='26'>
					?
				</text>
				<text x='41' y='14' fontSize='14' transform='rotate(-18 41 14)' opacity='0.7'>
					?
				</text>
				<text x='79' y='14' fontSize='14' transform='rotate(18 79 14)' opacity='0.7'>
					?
				</text>
			</g>
		</svg>
	)
}
