import { cookies } from 'next/headers'
import { closePanel, panelEnv } from '@lib/server/panel'
import { PRIVATE } from '@lib/server/session'

export async function POST() {
	if (!panelEnv()) return new Response(null, { status: 404, headers: PRIVATE })
	closePanel(await cookies(), process.env.NODE_ENV === 'production')
	return new Response(null, { status: 303, headers: { ...PRIVATE, Location: '/panel' } })
}
