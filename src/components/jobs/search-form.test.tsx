import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import es from '../../../messages/es.json'
import { SearchForm } from '@components/jobs/search-form'
import Jobs from '@models/jobs'

function render(url: string) {
	const filters = Jobs.fromParams(new URL(url, 'http://x.test').searchParams)
	return renderToStaticMarkup(
		<NextIntlClientProvider locale='es' messages={es} timeZone='UTC'>
			<SearchForm filters={filters} />
		</NextIntlClientProvider>
	)
}

/** The disabled attribute, not the `disabled:` classes. */
const DISABLED = /\sdisabled=""/

/** The opening tag of the element whose id the label named `label` points to, and the text up to the next tag. */
function controlOf(html: string, label: string) {
	const id = html.match(new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}</label>`))?.[1]
	assert.ok(id, `a label ${label}`)
	const control = html.match(new RegExp(`<[a-z]+[^>]*id="${id}"[^>]*>[^<]*(?:<[^/][^>]*>)*[^<]*`))?.[0]
	assert.ok(control, `the control of ${label}`)
	return control
}

test('outside Spain the work mode shows Remoto and the province stays empty, both disabled', () => {
	const html = render('/?country=MX&province=madrid&mode=HYBRID')
	const mode = controlOf(html, 'Modalidad')
	assert.match(mode, DISABLED)
	assert.match(mode, />Remoto$/)
	const province = controlOf(html, 'Provincia')
	assert.match(province, DISABLED)
	assert.match(province, new RegExp(`placeholder="${es.Jobs.provinceSpainOnly}"`))
	assert.doesNotMatch(html, /Madrid/)
})

test('in Spain both filters can be used', () => {
	const html = render('/?province=madrid&mode=HYBRID')
	const mode = controlOf(html, 'Modalidad')
	assert.doesNotMatch(mode, DISABLED)
	assert.match(mode, />Híbrido$/)
	assert.doesNotMatch(controlOf(html, 'Provincia'), DISABLED)
	assert.match(html, /Madrid/)
})
