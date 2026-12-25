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

/** The button that unfolds the filters on a phone: its opening tag, and its text without tags. */
function filtersButton(html: string) {
	const [, tag, content] = html.match(/(<button[^>]*aria-controls="[^"]*-where [^"]*-what"[^>]*>)(.*?)<\/button>/) ?? []
	assert.ok(tag, 'the Filtros button')
	return { tag, text: content.replace(/<[^>]*>/g, '') }
}

test('on a phone the filters start folded, a link that brings some included', () => {
	const html = render('/?tech=react&salary=50000')
	const { tag } = filtersButton(html)
	assert.match(tag, /aria-expanded="false"/)
	for (const id of tag.match(/aria-controls="([^"]+)"/)![1].split(' ')) {
		const section = html.match(new RegExp(`<div[^>]*id="${id}"[^>]*>`))?.[0] ?? ''
		assert.match(section, /max-sm:hidden/, id)
	}
})

test('the Filtros button counts the kinds of filter in use, not the country nor the search', () => {
	assert.equal(filtersButton(render('/?q=react&country=MX')).text, 'Filtros')
	assert.equal(filtersButton(render('/?salary=50000')).text, 'Filtros1 1 filtro puesto')
	assert.equal(filtersButton(render('/?tech=react,typescript&level=SENIOR')).text, 'Filtros2 2 filtros puestos')
	assert.equal(filtersButton(render('/?province=madrid&mode=HYBRID&tech=react&level=SENIOR&since=WEEK&salary=50000')).text, 'Filtros6 6 filtros puestos')
	// Outside Spain these two do nothing.
	assert.equal(filtersButton(render('/?country=MX&province=madrid&mode=HYBRID')).text, 'Filtros')
})
