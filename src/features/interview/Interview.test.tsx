import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Answer } from './types'
import { useRecorder } from './useRecorder'
import { deviceFiles, disk, keep } from '@/test/fakeDevice'
import { fakeServer, file, logIn, open, Refuse } from '@/test/fakeServer'

beforeEach(logIn)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const report = (b: { answers: Answer[] }) => ({ id: 'r', source: 'cv.pdf', score: null as number | null, tips: ['Aim for one to two minutes.'], name: 'Interview report.txt', text: 'The report', answers: b.answers.map((a) => ({ ...a, words: 1, fillers: 0 })) })
const cv = () => keep({ name: 'cv.pdf', kind: 'Resume' })

async function answer(text: string, next: string) {
  await userEvent.type(screen.getByLabelText('Or type your answer'), text)
  await userEvent.click(button(next))
}
const start = async () => userEvent.click(await screen.findByRole('button', { name: 'Start interview' }))

it('only offers resumes and notes that are here', async () => {
  fakeServer({ files: [file({ name: 'on-my-phone.txt' })] }); cv(); keep({ id: 'b', name: 'bill.png', kind: 'Bill' })
  open('/interview')
  expect(await screen.findByRole('radio', { name: 'cv.pdf Resume' })).toBeChecked()
  expect(screen.getAllByRole('radio')).toHaveLength(1)
})

it('points to the vault when there is nothing to practise with', async () => {
  fakeServer()
  open('/interview')
  expect(await screen.findByRole('link', { name: 'Add one in your vault' })).toHaveAttribute('href', '/vault')
  expect(button('Start interview')).toBeDisabled()
})

it('asks the questions, then shows no score and saves the report only when asked', async () => {
  const server = (cv(), fakeServer)({}, { 'POST /interviews': report })
  open('/interview')
  await start()
  expect(await screen.findByRole('heading', { name: 'Question A' })).toBeVisible()
  expect(button('Next question')).toBeDisabled()
  await answer('One', 'Next question')
  expect(screen.getByLabelText('Or type your answer')).toHaveValue('')
  await answer('Two', 'Next question')
  await answer('Three', 'Finish interview')
  expect(await screen.findByRole('heading', { name: 'Your answers' })).toBeVisible()
  expect(screen.queryByText('out of 100', { exact: false })).toBeNull()
  expect(screen.getByText(/There is no score, because no answer was read/)).toBeVisible()
  expect(screen.getAllByText('Not scored, 1 word, 0 filler words')).toHaveLength(3)
  expect(server.sent('POST /interviews')).toEqual([{ source: 'cv.pdf', kind: 'Resume', ai: false, job: '', answers: [
    { question: 'Question A', text: 'One', seconds: 0 }, { question: 'Question B', text: 'Two', seconds: 0 }, { question: 'Question C', text: 'Three', seconds: 0 }] }])
  expect(disk.size).toBe(1)
  await userEvent.click(button('Save in my vault'))
  expect(await screen.findByRole('button', { name: 'Saved' })).toBeDisabled()
  expect([...disk.values()].at(-1)).toMatchObject({ name: 'Interview report.txt', kind: 'Report' })
  expect(server.sent('POST /files')).toEqual([])
  await userEvent.click(button('Practise again'))
  expect(screen.getByRole('heading', { name: 'Interview' })).toBeVisible()
})

it('says why the report was not saved', async () => {
  cv(); fakeServer({}, { 'POST /interviews/questions': () => ['Only question'], 'POST /interviews': report })
  open('/interview')
  await start()
  await screen.findByRole('heading', { name: 'Only question' })
  await answer('My answer', 'Finish interview')
  await screen.findByRole('heading', { name: 'Your answers' })
  vi.spyOn(deviceFiles, 'put').mockRejectedValue(new Error('There is not enough space.'))
  await userEvent.click(button('Save in my vault'))
  expect(await screen.findByRole('alertdialog', { name: 'The report was not saved' })).toHaveTextContent('not enough space')
})

it('keeps the last answer when the score fails, so it can be sent again', async () => {
  const server = (cv(), fakeServer)({}, { 'POST /interviews/questions': () => ['Only question'], 'POST /interviews': () => { throw new Refuse(400, 'Check the answer.') } })
  open('/interview')
  await start()
  await screen.findByRole('heading', { name: 'Only question' })
  await answer('My answer', 'Finish interview')
  expect(await screen.findByRole('alertdialog', { name: 'The interview was not finished' })).toHaveTextContent('Check the answer')
  await userEvent.click(button('OK'))
  expect(screen.getByLabelText('Or type your answer')).toHaveValue('My answer')
  server.routes['POST /interviews'] = report
  await userEvent.click(button('Finish interview'))
  expect(await screen.findByRole('heading', { name: 'Your answers' })).toBeVisible()
})

it('says why an interview did not start, and can try again', async () => {
  const server = (cv(), fakeServer)({}, { 'POST /interviews/questions': () => { throw new Refuse(503) } })
  open('/interview')
  await start()
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('isn’t responding')
  await userEvent.click(button('OK'))
  server.routes['POST /interviews/questions'] = () => ['Q']
  await start()
  expect(await screen.findByRole('heading', { name: 'Q' })).toBeVisible()
})

function fakeMicrophone(allowed = true) {
  const stop = vi.fn()
  const getUserMedia = vi.fn(async () => { if (!allowed) throw new Error('blocked'); return { getTracks: () => [{ stop }] } })
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  vi.stubGlobal('MediaRecorder', class {
    state = 'inactive'; mimeType = 'audio/webm'; onstop = () => {}; ondataavailable = () => {}
    start() { this.state = 'recording' }
    stop() { this.state = 'inactive'; this.onstop() }
  })
  return { stop, getUserMedia }
}

it('records an answer and turns the microphone off', async () => {
  const mic = fakeMicrophone()
  const { result } = renderHook(useRecorder)
  await act(() => result.current.start())
  expect(result.current.recording).toBe(true)
  act(() => result.current.stop())
  await waitFor(() => expect(result.current.url).toBe('blob:test'))
  expect(mic.stop).toHaveBeenCalled()
})

it('opens the microphone once when Record is pressed twice', async () => {
  const mic = fakeMicrophone()
  const { result } = renderHook(useRecorder)
  await act(async () => { await Promise.all([result.current.start(), result.current.start()]) })
  expect(mic.getUserMedia).toHaveBeenCalledTimes(1)
})

it('turns the microphone off when leaving the page', async () => {
  const mic = fakeMicrophone()
  const { result, unmount } = renderHook(useRecorder)
  await act(() => result.current.start())
  unmount()
  expect(mic.stop).toHaveBeenCalled()
})

it('suggests typing when the microphone is blocked', async () => {
  fakeMicrophone(false)
  const { result } = renderHook(useRecorder)
  await act(() => result.current.start())
  expect(result.current.error).toMatch(/type your answer/)
})

const resume = { score: 64, parts: [{ name: 'Skills', points: 18 }], good: ['Clear projects.'], improve: ['Add numbers to your project.'], missing: ['Docker'] }
const reads = { 'GET /ai': () => ({ on: true }), 'POST /interviews/prepare': () => ({ questions: ['Why Java?'], resume }), 'POST /interviews/questions': () => ['Standard?'] }
const marked = (b: { answers: Answer[] }) => ({ ...report(b), score: 72, answers: b.answers.map((a) => ({ ...a, words: 1, fillers: 0, feedback: { score: 4, good: 'Clear.', improve: 'Add an example.' } })) })

it('makes questions for the job from a resume, then shows both scores and the feedback', async () => {
  const server = (cv(), fakeServer)({}, { ...reads, 'POST /interviews': marked })
  open('/interview')
  expect(await screen.findByText(/Google reads the file/)).toBeVisible()
  await userEvent.type(screen.getByLabelText('Job description (optional)'), 'Java developer')
  await start()
  expect(await screen.findByText('Why Java?')).toBeVisible()
  const form = server.sent('POST /interviews/prepare')[0] as FormData
  expect([form.get('kind'), form.get('job'), (form.get('file') as File).name]).toEqual(['Resume', 'Java developer', 'cv.pdf'])
  await answer('Fast', 'Finish interview')
  expect(await screen.findByText('64')).toBeVisible()
  expect(screen.getByText('72')).toBeVisible()
  expect(screen.getByText('Add an example.')).toBeVisible()
  expect(screen.getByText('Add numbers to your project.')).toBeVisible()
  expect(screen.getByText(/comes from 1 of 1 answers/)).toBeVisible()
  expect(server.sent('POST /interviews')).toMatchObject([{ source: 'cv.pdf', ai: true, job: 'Java developer' }])
})

it('sends nothing to be read when that is turned off', async () => {
  const server = (cv(), fakeServer)({}, { ...reads, 'POST /interviews': report })
  open('/interview')
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Questions from my file' }))
  await start()
  expect(await screen.findByText('Standard?')).toBeVisible()
  await answer('Fast', 'Finish interview')
  await screen.findByRole('heading', { name: 'Your answers' })
  expect(server.sent('POST /interviews/prepare')).toEqual([])
  expect(server.sent('POST /interviews')).toMatchObject([{ ai: false }])
})

it('goes on with standard questions when the file cannot be read, and says when there is no feedback', async () => {
  cv(); fakeServer({}, { ...reads, 'POST /interviews/prepare': () => { throw new Refuse(503, 'This is busy.') }, 'POST /interviews': (b: { answers: Answer[] }) => ({ ...report(b), problem: 'This is busy.' }) })
  open('/interview')
  await start()
  expect(await screen.findByRole('alertdialog', { name: 'These are standard questions' })).toHaveTextContent('This is busy.')
  await userEvent.click(button('OK'))
  await answer('Rows', 'Finish interview')
  expect(await screen.findByText(/could not be read this time. This is busy/)).toBeVisible()
})

const speak = async (next: string) => {
  await userEvent.click(button('Record answer'))
  await userEvent.click(button('Stop recording'))
  await userEvent.click(button(next))
}

it('turns a voice answer into text and scores it', async () => {
  fakeMicrophone()
  const server = (cv(), fakeServer)({}, { ...reads, 'POST /interviews/transcribe': () => ({ text: 'Because it runs anywhere.' }), 'POST /interviews': marked })
  open('/interview')
  await start()
  await speak('Finish interview')
  expect(await screen.findByText('Because it runs anywhere.')).toBeVisible()
  expect(server.sent('POST /interviews/transcribe')).toHaveLength(1)
  expect(server.sent('POST /interviews')).toMatchObject([{ answers: [{ text: 'Because it runs anywhere.' }] }])
})

it('keeps voice answers on the device when that is chosen', async () => {
  fakeMicrophone()
  const server = (cv(), fakeServer)({}, { ...reads, 'POST /interviews': report })
  open('/interview')
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Score my voice answers' }))
  await start()
  expect(await screen.findByText(/Only typed answers get a score/)).toBeVisible()
  await speak('Finish interview')
  await screen.findByRole('heading', { name: 'Your answers' })
  expect(server.sent('POST /interviews/transcribe')).toEqual([])
})

it('says when a reached limit opens again, and can go on without a score', async () => {
  fakeMicrophone()
  const limit = 'Today’s free limit is reached. Try again tomorrow after 1:30 PM.'
  const server = (cv(), fakeServer)({}, { ...reads, 'POST /interviews/transcribe': () => { throw new Refuse(503, limit) }, 'POST /interviews': report })
  open('/interview')
  await start()
  await speak('Finish interview')
  expect(await screen.findByRole('alert')).toHaveTextContent(`${limit} You can also type your answer.`)
  await userEvent.click(button('Go on without a score'))
  await screen.findByRole('heading', { name: 'Your answers' })
  expect(server.sent('POST /interviews/transcribe')).toHaveLength(1)
  expect(server.sent('POST /interviews')).toMatchObject([{ answers: [{ text: '' }] }])
})

it('scores a resume, says what is missing, and practises on it', async () => {
  cv(); keep({ id: 'n1', name: 'dbms.txt' }); fakeServer({}, reads)
  open('/interview/resume')
  expect(await screen.findAllByRole('radio')).toHaveLength(1)
  await userEvent.click(button('Check my resume'))
  expect(await screen.findByText('64')).toBeVisible()
  expect(screen.getByText('18 of 25')).toBeVisible()
  expect(screen.getByText('Docker')).toBeVisible()
  await userEvent.click(button('Practise questions on it'))
  expect(screen.getByText('Why Java?')).toBeVisible()
})

it('says why a resume was not scored, and when scores are off', async () => {
  cv(); const server = fakeServer({}, { ...reads, 'POST /interviews/prepare': () => { throw new Refuse(400, 'No text was found in this file.') } })
  open('/interview/resume')
  await userEvent.click(await screen.findByRole('button', { name: 'Check my resume' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('No text was found')
  server.routes['GET /ai'] = () => ({ on: false })
  await userEvent.click(screen.getByRole('link', { name: 'Practise' }))
  await userEvent.click(screen.getByRole('link', { name: 'Resume score' }))
  expect(await screen.findByText(/not available right now/)).toBeVisible()
})

it('shows only the scores in the history, and can delete one', async () => {
  let list = [{ id: 's1', kind: 'Interview', title: 'cv.pdf', score: 81, madeAt: '2026-12-26T10:00:00Z' }]
  fakeServer({}, { 'GET /interviews/scores': () => list, 'DELETE /interviews/scores/s1': () => { list = [] } })
  open('/interview/history')
  expect(await screen.findByText('81')).toBeVisible()
  await userEvent.click(button('Delete the score of cv.pdf'))
  await userEvent.click(button('Delete'))
  expect(await screen.findByText(/No scores yet/)).toBeVisible()
})
