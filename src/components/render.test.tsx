import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import Render from '@components/render'

test('Render.If and Render.Else follow the parent Render value', () => {
	const html = (value: string | null) =>
		renderToStaticMarkup(
			<Render value={value}>
				<Render.If>yes</Render.If>
				<Render.Else>no</Render.Else>
			</Render>
		)
	assert.equal(html('x'), 'yes')
	assert.equal(html(null), 'no')
})

test('Render.If and Render.Else read their own value without a parent', () => {
	assert.equal(renderToStaticMarkup(<Render.If value="x">yes</Render.If>), 'yes')
	assert.equal(renderToStaticMarkup(<Render.If value={null}>yes</Render.If>), '')
	assert.equal(renderToStaticMarkup(<Render.Else value="x">no</Render.Else>), '')
	assert.equal(renderToStaticMarkup(<Render.Else value={null}>no</Render.Else>), 'no')
})

test('their own value wins over the parent, even when it is falsy', () => {
	const html = renderToStaticMarkup(
		<Render value="x">
			<Render.If value={0}>yes</Render.If>
			<Render.Else value={0}>no</Render.Else>
		</Render>
	)
	assert.equal(html, 'no')
})
