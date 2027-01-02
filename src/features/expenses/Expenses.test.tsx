import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { dayKey } from '@/shared/lib/format'
import { disk } from '@/test/fakeDevice'
import { expense, fakeServer, logIn, open, Refuse } from '@/test/fakeServer'

beforeEach(logIn)
const button = (name: string | RegExp) => screen.getByRole('button', { name })

it('adds an expense and updates the total', async () => {
  const server = fakeServer({ expenses: [expense({ amount: 100 })] })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }))
  await userEvent.type(screen.getByLabelText('Amount (₹)'), '45.50')
  await userEvent.type(screen.getByLabelText('What was it for?'), ' Notebook ')
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Study')
  await userEvent.click(button('Save expense'))
  expect(await screen.findByText('Notebook')).toBeVisible()
  expect(screen.getByText('₹145.50')).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent('POST /expenses')).toEqual([{ title: 'Notebook', amount: 45.5, date: dayKey(), time: expect.stringMatching(/^\d\d:\d\d$/), category: 'Study' }])
  expect(screen.getByRole('status')).toHaveTextContent('Expense saved')
})

it('keeps the form open when saving fails', async () => {
  fakeServer({}, { 'POST /expenses': () => { throw new Refuse(400, 'Enter an amount above 0.') } })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }))
  await userEvent.type(screen.getByLabelText('Amount (₹)'), '5')
  await userEvent.type(screen.getByLabelText('What was it for?'), 'Pen')
  await userEvent.click(button('Save expense'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter an amount above 0.')
  expect(screen.getByLabelText('What was it for?')).toHaveValue('Pen')
})

it('deletes only after asking', async () => {
  const server = fakeServer({ expenses: [expense({ id: 'x1', title: 'Pizza' })] })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Pizza' }))
  expect(screen.getByRole('alertdialog', { name: 'Delete this expense?' })).toHaveTextContent('Pizza, ₹20')
  await userEvent.click(button('Cancel'))
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(server.state.expenses).toHaveLength(1)
  await userEvent.click(button('Delete Pizza'))
  await userEvent.click(button('Delete'))
  expect(await screen.findByText(/No expenses yet/)).toBeVisible()
})

it('sets a budget and warns when it is passed', async () => {
  fakeServer({ expenses: [expense({ amount: 600 })] })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Set a budget' }))
  await userEvent.type(screen.getByLabelText('Budget (₹)'), '500')
  await userEvent.click(button('Save budget'))
  expect(await screen.findByText('You are ₹100 over your budget.')).toBeVisible()
  expect(button('Change ₹500 budget')).toBeVisible()
})

it('does not say “over budget” when spending equals the budget', async () => {
  fakeServer({ budget: 0.3, expenses: [expense({ amount: 0.1 }), expense({ amount: 0.2 })] })
  open('/expenses')
  expect(await screen.findByText('Careful: 100% used. ₹0 left this month.')).toBeVisible()
})

it('filters by category, with the total of what is shown', async () => {
  fakeServer({ expenses: [expense({ title: 'Dosa' }), expense({ title: 'Metro', amount: 35, category: 'Travel' })] })
  open('/expenses/all')
  await userEvent.selectOptions(await screen.findByLabelText('Filter by category'), 'Travel')
  expect(screen.getByText('Metro')).toBeVisible()
  expect(screen.queryByText('Dosa')).toBeNull()
  expect(screen.getByText('₹35 in total')).toBeVisible()
})

it('shows the five latest, and the rest on their own page', async () => {
  fakeServer({ expenses: Array.from({ length: 6 }, (_, i) => expense({ title: `Tea ${i}` })) })
  open('/expenses')
  expect(await screen.findByText('Tea 4')).toBeVisible()
  expect(screen.queryByText('Tea 5')).toBeNull()
  await userEvent.click(screen.getByRole('link', { name: 'See all' }))
  expect(await screen.findByText('Tea 5')).toBeVisible()
})

it('answers a question', async () => {
  fakeServer({ expenses: [expense({ amount: 75 })] })
  open('/expenses/insights')
  await userEvent.click(await screen.findByRole('button', { name: 'Ask' }))
  expect(screen.getByText('You spent ₹75 on food this week, across 1 expense.')).toBeVisible()
  expect(screen.queryByText(/Google/)).toBeNull()
})

const readsOn = { 'GET /ai': () => ({ on: true }) }
const bill = { title: 'Annapurna Mess', amount: 249.5, date: '2026-01-05', time: '13:05', category: 'Study' }

it('sends only the question and the day to be answered', async () => {
  const server = fakeServer({ expenses: [expense({ title: 'Secret' })] }, { ...readsOn, 'POST /expenses/ask': () => ({ answer: 'You spent ₹75.' }) })
  open('/expenses/insights')
  await userEvent.click(await screen.findByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('You spent ₹75.')).toBeVisible()
  expect(server.sent('POST /expenses/ask')).toEqual([{ question: 'How much did I spend on food this week?', today: dayKey() }])
})

it('works out a simple answer when the server cannot', async () => {
  fakeServer({ expenses: [expense({ amount: 75 })] }, { ...readsOn, 'POST /expenses/ask': () => { throw new Refuse(503, 'This is busy.') } })
  open('/expenses/insights')
  await userEvent.click(await screen.findByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('This is busy. From this page: You spent ₹75 on food this week, across 1 expense.')).toBeVisible()
})

async function scan(handlers: Parameters<typeof fakeServer>[1]) {
  const server = fakeServer({}, handlers)
  const { container } = open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Scan bill or UPI' }))
  const notice = screen.queryByText(/sent to Google/)
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'upi.png', { type: 'image/png' }))
  return { server, notice }
}

it('fills in the form from a UPI screenshot, after saying where it goes', async () => {
  const { server, notice } = await scan({ ...readsOn, 'POST /expenses/read-bill': () => bill })
  expect(notice).not.toBeNull()
  expect(await screen.findByText(/Check every detail/)).toBeVisible()
  expect(screen.getByLabelText('Amount (₹)')).toHaveValue(249.5)
  expect((server.sent('POST /expenses/read-bill')[0] as FormData).get('file')).toMatchObject({ name: 'upi.png', type: 'image/png' })
  expect(server.sent('POST /expenses')).toEqual([])
  await userEvent.click(button('Save expense'))
  await waitFor(() => expect(server.sent('POST /expenses')).toEqual([bill]))
})

it('says what was not clear in the picture', async () => {
  await scan({ ...readsOn, 'POST /expenses/read-bill': () => ({ title: null, amount: null, date: '2026-01-05', time: null, category: null }) })
  expect(await screen.findByText(/amount was not clear.*shows no time/)).toBeVisible()
  expect(screen.getByLabelText('Amount (₹)')).toHaveValue(null)
})

it('opens an empty form when the picture cannot be read', async () => {
  await scan({ ...readsOn, 'POST /expenses/read-bill': () => { throw new Refuse(400, 'No bill or payment was found.') } })
  expect(await screen.findByText(/No bill or payment was found. The picture is saved in your vault/)).toBeVisible()
  expect(screen.getByLabelText('What was it for?')).toHaveValue('')
})

it('does not open the form when the window was closed while reading', async () => {
  let finish: (r: unknown) => void = () => {}
  await scan({ ...readsOn, 'POST /expenses/read-bill': () => new Promise((done) => { finish = done }) })
  await screen.findByText(/^Reading the amount/)
  await userEvent.click(button('Close'))
  finish(bill)
  await new Promise((done) => setTimeout(done, 50))
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('only keeps the picture when the server cannot read it', async () => {
  const { server, notice } = await scan({})
  expect(notice).toBeNull()
  expect(await screen.findByText(/picture is saved in your vault/)).toBeVisible()
  expect([...disk.values()]).toMatchObject([{ name: 'upi.png', kind: 'Bill' }])
  expect(server.sent('POST /expenses/read-bill')).toEqual([])
  expect(server.sent('POST /files')).toEqual([])
})

it('offers to try again when the page cannot load', async () => {
  const server = fakeServer({ expenses: [expense({ title: 'Pizza' })] })
  const works = server.routes['GET /expenses']
  server.routes['GET /expenses'] = () => { throw new TypeError('offline') }
  open('/expenses')
  expect(await screen.findByRole('alert')).toHaveTextContent('Can’t reach the server')
  server.routes['GET /expenses'] = works
  await userEvent.click(button('Try again'))
  expect(await screen.findByText('Pizza')).toBeVisible()
})

it('keeps the page when a refresh fails', async () => {
  const server = fakeServer({ expenses: [expense({ id: 'x1', title: 'Pizza' })] })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Pizza' }))
  server.routes['GET /expenses'] = () => { throw new Refuse(503) }
  await userEvent.click(button('Delete'))
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('isn’t responding'))
  expect(screen.getByRole('heading', { name: 'Expenses' })).toBeVisible()
})

it('keeps the alert open and says why when deleting fails', async () => {
  fakeServer({ expenses: [expense({ title: 'Pizza' })] }, { 'DELETE /expenses/:id': () => { throw new Refuse(503) } })
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Pizza' }))
  await userEvent.click(button('Delete'))
  expect(await screen.findByRole('alert')).toHaveTextContent('isn’t responding')
  expect(screen.getByRole('alertdialog')).toBeVisible()
  expect(button('Delete')).toBeEnabled()
})

async function openCalendar() {
  vi.useFakeTimers({ now: new Date(2026, 11, 26, 16, 5), toFake: ['Date'] })
  const server = fakeServer()
  open('/expenses')
  await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }))
  await userEvent.type(screen.getByLabelText('Amount (₹)'), '5')
  await userEvent.type(screen.getByLabelText('What was it for?'), 'Pen')
  await userEvent.click(button(/^Date and time/))
  return server
}

it('saves the day and time picked in the calendar', async () => {
  const server = await openCalendar()
  expect(button('26 December 2026')).toHaveAttribute('aria-pressed', 'true')
  expect(button('27 December 2026')).toBeDisabled()
  expect(button('Next month')).toBeDisabled()
  await userEvent.click(button('Previous month'))
  await userEvent.click(button('30 November 2026'))
  await userEvent.clear(screen.getByLabelText('Hour'))
  await userEvent.type(screen.getByLabelText('Hour'), '9')
  await userEvent.type(screen.getByLabelText('Minute'), '47')
  await userEvent.click(button('Minute up'))
  await userEvent.click(button('AM'))
  await userEvent.click(button('Done'))
  expect(button('Date and time 30 Nov, 9:48 am')).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(button('Save expense'))
  expect(await screen.findByText('Food, 30 Nov, 9:48 am')).toBeVisible()
  expect(server.sent('POST /expenses')).toMatchObject([{ date: '2026-11-30', time: '09:48' }])
})

it('does not save a time that is still to come', async () => {
  const server = await openCalendar()
  await userEvent.click(button('Hour up'))
  await userEvent.click(button('Save expense'))
  expect(screen.getByRole('alert')).toHaveTextContent('already passed')
  expect(server.sent('POST /expenses')).toEqual([])
  await userEvent.click(button('Now'))
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.click(button('Save expense'))
  await waitFor(() => expect(server.sent('POST /expenses')).toMatchObject([{ date: '2026-12-26', time: '16:05' }]))
})

it('moves through the calendar with the arrow keys', async () => {
  await openCalendar()
  button('26 December 2026').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(button('26 December 2026')).toHaveFocus()
  for (const [key, day] of [['ArrowLeft', '25 December 2026'], ['ArrowUp', '18 December 2026'], ['ArrowDown', '25 December 2026']]) {
    fireEvent.keyDown(document.activeElement!, { key })
    await waitFor(() => expect(button(day)).toHaveFocus())
  }
})
