import { cookies } from 'next/headers'
import { checkPassword, openPanel, panelEnv } from '@lib/server/panel'
import { PRIVATE } from '@lib/server/session'

/** Opens the owner's panel. A plain form posts here, so the limit on /api covers it and it works without JavaScript. */
export async function POST(request: Request) {
	const env = panelEnv()
	if (!env) return new Response(null, { status: 404, headers: PRIVATE })

	// A body that is not a form is a wrong password too.
	const form = await request.formData().catch(() => new FormData())
	let target = '/panel?error=1'
	if (checkPassword(form.get('password'), env.password)) {
		openPanel(await cookies(), env.password, process.env.NODE_ENV === 'production')
		target = '/panel'
	}
	// 303: the browser follows it with a GET.
	return new Response(null, { status: 303, headers: { ...PRIVATE, Location: target } })
}
