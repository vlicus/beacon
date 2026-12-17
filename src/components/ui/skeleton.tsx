import cn from '@utils/cn'
import { DivProps } from '@components/ui/input-group'

function Skeleton(context: DivProps) {
	const { className, ...props } = context
	return <div data-slot='skeleton' className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />
}

export { Skeleton }
