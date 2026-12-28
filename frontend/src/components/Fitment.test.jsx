import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ShopBoard from './ShopBoard'
import torqueText from './torqueText'
import { ann, car, click, server, startFakeServer, tire } from '../test/fakeServer'

startFakeServer()

const setup = (size, more) => ({ factory: true, front: { size, label: `${size} 91H`, rim: '7Jx17 ET45' }, rear: null, frontPsi: 33, rearPsi: 32, ...more })
const version = (id, trims, setups) => ({ id, name: `Engine ${id}`, trims, boltPattern: '5x114.3', centerBore: '64.1', fasteners: 'Lug nuts M12 x 1.5', torque: '108 Nm', setups })
const models = [{ slug: 'fit', name: 'Fit' }, { slug: 'civic', name: 'Civic' }]
const pick = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

async function lookUp(reply, trim = '') {
  server.replies['GET /cars/3/fitment'] = reply
  server.replies['GET /customers/7'] = { ...ann, cars: [{ ...car, trim }] }
  render(<ShopBoard shopId={1} shopName="Tires" />)
  fireEvent.click(await screen.findByText('#1', { exact: false }))
  fireEvent.click(await screen.findByRole('button', { name: 'Look up tire sizes' }))
}

describe('tire sizes that fit', () => {
  it('finds the services that use a size', async () => {
    server.replies['GET /services'] = ['Defender 275/65R18 LT', 'Value 215/50R17'].map((name, i) => (
      { name: `Set ${i}`, items: JSON.stringify([{ kind: 'part', inventoryId: tire.id, name, qty: 4, price: 100 }]) }))
    await lookUp({ models, model: 'fit', versions: [version('a', [], [
      setup('215/50R17'),
      setup('LT275/65R18', { factory: false, rear: { size: '285/65R18', label: '285/65R18', rim: '9Jx18' } }),
    ])] })
    expect(await screen.findByText('7Jx17 ET45, 33 psi front, 32 psi rear')).toBeTruthy()
    expect(screen.getByText('Bolt pattern 5x114.3, Center bore 64.1 mm, Lug nuts M12 x 1.5, Torque 80 ft-lb (108 Nm)')).toBeTruthy()
    expect(screen.getByText('Other sizes that fit')).toBeTruthy()
    click('215/50R17 91H')
    expect(screen.getByRole('button', { name: 'Add Set 1' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Add Set 0' })).toBeNull()
    click('Front: LT275/65R18 91H')
    expect(screen.getByRole('button', { name: 'Add Set 0' })).toBeTruthy()
    click('Rear: 285/65R18')
    expect(screen.getByText('No canned services match.')).toBeTruthy()
  })

  it('does not guess between versions', async () => {
    const versions = [version('a', ['LX', 'EX'], [setup('215/50R17')]), version('b', ['LX', 'Si'], [setup('235/40R18')])]
    await lookUp({ models, model: 'fit', versions }, 'LX')
    expect((await screen.findByLabelText('Engine and trim')).value).toBe('')
    expect(screen.queryByText('Factory sizes')).toBeNull()
    pick('Engine and trim', 'b')
    expect(screen.getByRole('button', { name: '235/40R18 91H' })).toBeTruthy()
  })

  it('uses the trim when only one version has it', async () => {
    await lookUp({ models, model: 'fit', versions: [version('a', ['LX'], []), version('b', ['Si'], [])] }, 'si')
    expect((await screen.findByLabelText('Engine and trim')).value).toBe('b')
  })

  it('asks for the model when it is not clear', async () => {
    await lookUp((_, query) => (query === 'model=civic' ? { models, model: 'civic', versions: [] } : { models, model: null, versions: [] }))
    expect((await screen.findByLabelText('Model')).value).toBe('')
    pick('Model', 'civic')
    expect(await screen.findByText('No tire sizes were found for this model.')).toBeTruthy()
  })

  it('explains problems', async () => {
    await lookUp(() => new Response(JSON.stringify({ message: 'Tire size lookup is not set up on the server.' }), { status: 503 }))
    expect(await screen.findByText('Tire size lookup is not set up on the server.')).toBeTruthy()
    server.replies['GET /cars/3/fitment'] = { models: [], model: null, versions: [] }
    click('Look up tire sizes')
    expect(await screen.findByText(/No tire sizes were found for a 2019 Honda/)).toBeTruthy()
  })

  it('shows torque in ft-lb', () => {
    expect(torqueText('204 Nm')).toBe('150 ft-lb (204 Nm)')
    expect(torqueText('100-120 Nm')).toBe('100-120 Nm')
  })
})
