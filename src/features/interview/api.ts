import { json, READING, send, upload, withFile } from '@/shared/lib/http'
import type { Answer, Prepared, Report, Score } from './types'
import type { FileKind } from '@/features/vault/types'

export const interviewApi = {
  questions: (name: string, kind: FileKind) => json<string[]>('POST', '/interviews/questions', { name, kind }),
  /** With personal on, Google reads the answers and the job description to give feedback. */
  finishInterview: (source: string, kind: FileKind, answers: Answer[], personal = false, job = '') => json<Report>('POST', '/interviews', { source, kind, answers, ai: personal, job }, false, { limit: READING }),
  /** Questions from a resume or notes, and the score of a resume. Google reads the file; the server keeps only the score. */
  prepare(file: File, kind: FileKind, job: string) {
    const form = withFile(file, kind)
    form.append('job', job)
    return upload<Prepared>('/interviews/prepare', form, READING)
  },
  /** Google turns a voice answer into text. The recording is not kept on the server. */
  async transcribe(clip: Blob) {
    const form = new FormData()
    form.append('file', clip, 'answer')
    return (await upload<{ text: string }>('/interviews/transcribe', form, READING)).text
  },
  scores: () => json<Score[]>('GET', '/interviews/scores'),
  deleteScore: (id: string) => send('DELETE', `/interviews/scores/${id}`),
}
