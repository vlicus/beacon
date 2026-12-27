import {
	ArrowUpIcon,
	BanknoteIcon,
	CalendarIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronUpIcon,
	CopyIcon,
	DownloadIcon,
	ExternalLinkIcon,
	EyeIcon,
	InfoIcon,
	LaptopIcon,
	MoonIcon,
	SailboatIcon,
	SearchIcon,
	Share2Icon,
	SignalIcon,
	SparklesIcon,
	SunIcon,
	UploadIcon,
	XIcon
} from 'lucide-react'

import type { LucideProps } from 'lucide-react'

import { FaLinkedin, FaGithub, FaGoogle } from 'react-icons/fa'

/**
 * Every icon the app shows, by name. Each one listed here goes into the bundle of any page that uses
 * Icon, so list only what is used. A name that is not listed fails the typecheck.
 */
const library = {
	'fa:linkedin': FaLinkedin,
	'fa:github': FaGithub,
	'fa:google': FaGoogle,
	'lucide:arrow-up': ArrowUpIcon,
	'lucide:banknote': BanknoteIcon,
	'lucide:calendar': CalendarIcon,
	'lucide:check': CheckIcon,
	'lucide:chevron-down': ChevronDownIcon,
	'lucide:chevron-up': ChevronUpIcon,
	'lucide:copy': CopyIcon,
	'lucide:download': DownloadIcon,
	'lucide:external-link': ExternalLinkIcon,
	'lucide:eye': EyeIcon,
	'lucide:info': InfoIcon,
	'lucide:laptop': LaptopIcon,
	'lucide:moon': MoonIcon,
	'lucide:sailboat': SailboatIcon,
	'lucide:search': SearchIcon,
	'lucide:share': Share2Icon,
	'lucide:signal': SignalIcon,
	'lucide:sparkles': SparklesIcon,
	'lucide:sun': SunIcon,
	'lucide:upload': UploadIcon,
	'lucide:x': XIcon
}

type IconType = keyof typeof library
type IconProps = LucideProps & { icon: IconType }

/**
 * An icon by name. It adds no classes of its own: shadcn sizes an svg inside a button, badge or menu
 * item only when the svg carries no `size-` class, so the size comes from the parent or the className.
 */
export function Icon(context: IconProps) {
	const { icon, ...props } = context
	const Svg = library[icon]
	return <Svg {...props} />
}

export type { IconType }
export default Icon
