export interface Answer { question: string; text: string; seconds: number }
export interface Report {
  source: string
  /** Out of 100, from the answers with feedback. Null when none were read. */
  score: number | null
  /** The score in the feedback is out of 5. An answer that was not read has no feedback. */
  answers: (Answer & { words: number; fillers: number; feedback?: { score: number; good: string; improve: string } | null })[]
  tips: string[]
  /** Why there is no feedback, when it was asked for. */
  problem?: string | null
  /** The report as a file, to save on this device. */
  name: string
  text: string
}
/** The score is out of 100, and each part out of 25. missing lists what the job asks for. */
export interface ResumeScore { score: number; parts: { name: string; points: number }[]; good: string[]; improve: string[]; missing: string[] }
export interface Prepared { questions: string[]; resume: ResumeScore | null }
/** One line of the history. The answers themselves are not kept. */
export interface Score { id: string; kind: 'Interview' | 'Resume'; title: string; score: number; madeAt: string }
