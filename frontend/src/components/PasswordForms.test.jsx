import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import Root from '../Root'
import { click, server, startFakeServer, type, until } from '../test/fakeServer'

startFakeServer()

it('sends a link to someone who forgot their password', async () => {
  server.refuse('GET /api/auth/me', 401)
  render(<Root />)
  click(await screen.findByText('Forgot your password?').then((b) => b.textContent))
  type('Email', 'sam')
  click('Send link')
  expect(screen.getByRole('alert').textContent).toBe('Email must look like name@example.com.')
  type('Email', ' sam@example.com ')
  server.refuse('POST /api/auth/forgot', 503, 'Reset emails aren’t set up yet.')
  click('Send link')
  await until(() => expect(screen.getByRole('alert').textContent).toBe('Reset emails aren’t set up yet.'))
  server.replies['POST /api/auth/forgot'] = undefined
  click('Send link')
  expect(await screen.findByText(/a link is on its way/)).toBeTruthy()
  expect(server.sent('/api/auth/forgot').at(-1)).toEqual({ email: 'sam@example.com' })
  click('Back to log in')
  expect(screen.getByText('Welcome back')).toBeTruthy()
})

it('chooses a new password from the link, even where the app was already open', async () => {
  server.refuse('GET /api/auth/me', 401)
  render(<Root />)
  await screen.findByText('Welcome back')
  act(() => {
    window.history.replaceState(null, '', '/#reset=abc_-1')
    window.dispatchEvent(new Event('hashchange'))
  })
  type('New password', 'short')
  click('Save password')
  expect(screen.getByRole('alert').textContent).toBe('Password must have 8 to 72 characters.')
  type('New password', 'new-password')
  click('Save password')
  expect(await screen.findByText(/new password is saved/)).toBeTruthy()
  expect(server.sent('/api/auth/reset')).toEqual([{ token: 'abc_-1', password: 'new-password' }])
  click('Go to log in')
  expect(await screen.findByText('Welcome back')).toBeTruthy()
  expect(window.location.hash).toBe('')
})
