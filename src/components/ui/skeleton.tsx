import { cn } from 'cn'

function Skeleton(context: React.ComponentProps<'div'>) {
	const { className, ...props } = context
	return <div data-slot='skeleton' className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />
}

export { Skeleton }
