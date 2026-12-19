import { expect, mock, test } from 'claude-code/testing'

const PATH = '/history/session.jsonl'

// Two rows as Claude Code keeps them, a prompt and the first block of a
// reply, and a line with a character outside ASCII to decode whole.
const LINES = [
  { type: 'summary', summary: 'ignored' },
  {
    type: 'user',
    uuid: 'u-1',
    timestamp: '2026-12-19T09:05:00.000Z',
    message: { role: 'user', content: 'héllo' },
  },
  {
    type: 'assistant',
    uuid: 'a-1',
    timestamp: '2026-12-19T09:05:07.000Z',
    message: { id: 'msg_1', role: 'assistant', content: [] },
  },
  {
    type: 'assistant',
    uuid: 'a-2',
    timestamp: '2026-12-19T09:47:30.000Z',
    message: { id: 'msg_1', role: 'assistant', content: [] },
  },
]

function base64Of(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

const FILE = LINES.map(line => JSON.stringify(line)).join('\n') + '\n'

const USER = {
  plugin: 'message-times',
  component: 'UserMessage',
  props: { text: 'héllo', origin: { kind: 'composer' }, isExpanded: false },
} as const

const REPLY = {
  plugin: 'message-times',
  component: 'AssistantMessage',
  props: { text: 'Hi', isFirstOfReply: true },
} as const

const TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2} \S+$/

test('a message shows the time the history file gives it', async ($, on) => {
  on('session.info', () => ({ value: { transcriptPath: PATH } }))
  on('fs.read', (_, e) => {
    const from = (e as { offset?: number }).offset ?? 0
    return { value: { base64: from === 0 ? base64Of(FILE) : '' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const clock = mock.clock(on, { now: Date.parse('2026-12-19T12:00:00.000Z') })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  // The read runs after session.start answers; let it finish.
  await clock.settle()

  for (const surface of ['terminal', 'desktop'] as const) {
    const user = await $.ui.mount({ ...USER, surface, requestId: 'u-1' })
    const stamp = await user.find({ type: 'Text', text: TIME })
    expect(stamp).toBeDefined()
    await user.unmount()

    // A reply is found by its row id and by its API message id alike.
    for (const requestId of ['a-1', 'msg_1']) {
      const reply = await $.ui.mount({ ...REPLY, surface, requestId })
      expect(await reply.find({ type: 'Text', text: TIME })).toBeDefined()
      await reply.unmount()
    }
  }
})

test('a reply keeps the time of its first block', async ($, on) => {
  on('session.info', () => ({ value: { transcriptPath: PATH } }))
  on('fs.read', (_, e) => {
    const from = (e as { offset?: number }).offset ?? 0
    return { value: { base64: from === 0 ? base64Of(FILE) : '' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const clock = mock.clock(on, { now: Date.parse('2026-12-19T12:00:00.000Z') })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  // The read runs after session.start answers; let it finish.
  await clock.settle()

  // The reply's API id carries its first block's time, not a later one's.
  const first = '2026-12-19 09:05 UTC'
  const ui = await $.ui.mount({ ...REPLY, surface: 'desktop', requestId: 'msg_1' })
  expect((await ui.find({ type: 'Text', text: TIME }))?.text).toBe(first)
  await ui.unmount()
})

test('a message with no known time is drawn as it was', async ($, on) => {
  on('session.info', () => ({ value: { transcriptPath: '' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const user = await $.ui.mount({ ...USER, surface: 'desktop', requestId: 'nope' })
  expect(await user.find({ type: 'Text', text: TIME })).toBeUndefined()
  await user.unmount()

  // A later block of a reply never carries a time.
  const later = await $.ui.mount({
    ...REPLY,
    props: { text: 'more', isFirstOfReply: false },
    surface: 'desktop',
    requestId: 'a-2',
  })
  expect(await later.find({ type: 'Text', text: TIME })).toBeUndefined()
  await later.unmount()
})

// Starts a session over the two-message history and answers the label the
// prompt and the reply are drawn with.
async function labels($: any, on: any): Promise<{ user?: string; reply?: string }> {
  on('session.info', () => ({ value: { transcriptPath: PATH } }))
  on('fs.read', (_: unknown, e: { offset?: number }) => {
    const from = e.offset ?? 0
    return { value: { base64: from === 0 ? base64Of(FILE) : '' } }
  })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  const clock = mock.clock(on, { now: Date.parse('2026-12-19T12:00:00.000Z') })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()

  const user = await $.ui.mount({ ...USER, surface: 'desktop', requestId: 'u-1' })
  const userText = (await user.find({ type: 'Text', text: TIME }))?.text
  await user.unmount()
  const reply = await $.ui.mount({ ...REPLY, surface: 'desktop', requestId: 'msg_1' })
  const replyText = (await reply.find({ type: 'Text', text: TIME }))?.text
  await reply.unmount()
  return { user: userText, reply: replyText }
}

test('with no time zone set, times show in the machine zone and say so', async ($, on) => {
  const { user, reply } = await labels($, on)
  expect(user).toBe('2026-12-19 09:05 UTC')
  expect(reply).toBe('2026-12-19 09:05 UTC')
})

test('London in winter shows GMT', { options: { timeZone: 'Europe/London' } }, async ($, on) => {
  expect((await labels($, on)).user).toBe('2026-12-19 09:05 GMT')
})

test('Paris shows CET', { options: { timeZone: 'Europe/Paris' } }, async ($, on) => {
  expect((await labels($, on)).user).toBe('2026-12-19 10:05 CET')
})

test('New York shows EST', { options: { timeZone: 'America/New_York' } }, async ($, on) => {
  expect((await labels($, on)).reply).toBe('2026-12-19 04:05 EST')
})

test('a zone with no short name shows its offset', { options: { timeZone: 'Asia/Kolkata' } }, async ($, on) => {
  expect((await labels($, on)).user).toBe('2026-12-19 14:35 GMT+5:30')
})

test('a zone behind midnight moves the date back', { options: { timeZone: 'Pacific/Honolulu' } }, async ($, on) => {
  expect((await labels($, on)).user).toBe('2026-12-18 23:05 HST')
})

test('an unknown time zone falls back to the machine zone', { options: { timeZone: 'Mars/Olympus' } }, async ($, on) => {
  expect((await labels($, on)).user).toBe('2026-12-19 09:05 UTC')
})
