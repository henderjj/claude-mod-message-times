import { atom, memberOf, read } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Stamp } from '../types'

// One value per message: when it was saved, in epoch milliseconds. Keyed by
// the id the transcript gives the row (`uuid`) and, for a reply, the API
// message id too, so whichever one the surface uses as `requestId` finds it.
const stamp = atom({ plugin: 'message-times', key: 'stamp' } as const, null as Stamp)

// The transcript is read in pieces this size and then only the new bytes.
const CHUNK = 1024 * 1024
const decoder = new TextDecoder()

type Reader = {
  path: string
  offset: number
  carry: Uint8Array
  seen: Set<string>
}

type Row = {
  type?: unknown
  uuid?: unknown
  timestamp?: unknown
  message?: { id?: unknown }
}

function bytesOf(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function two(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function format(at: number, now: number): string {
  const when = new Date(at)
  const isToday = new Date(now).toDateString() === when.toDateString()
  try {
    const time = when.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    })
    if (isToday) return time
    const day = when.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(new Date(now).getFullYear() === when.getFullYear()
        ? {}
        : { year: 'numeric' }),
    })
    return `${day}, ${time}`
  } catch {
    const time = `${two(when.getHours())}:${two(when.getMinutes())}`
    if (isToday) return time
    return `${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())} ${time}`
  }
}

// Module variables start over on a reload; the stamps in $.state do not,
// and a fresh read only writes the ones that are missing.
let reader: Reader | null = null
let queue: Promise<void> = Promise.resolve()

async function record($: EngineInterface, lines: string[], seen: Set<string>) {
  const writes: Promise<unknown>[] = []
  for (const line of lines) {
    if (line.length === 0) continue
    let row: Row
    try {
      row = JSON.parse(line) as Row
    } catch {
      continue
    }
    if (row.type !== 'user' && row.type !== 'assistant') continue
    if (typeof row.timestamp !== 'string') continue
    const at = Date.parse(row.timestamp)
    if (Number.isNaN(at)) continue

    const ids: string[] = []
    if (typeof row.uuid === 'string') ids.push(row.uuid)
    if (row.type === 'assistant' && typeof row.message?.id === 'string') {
      ids.push(row.message.id)
    }
    for (const id of ids) {
      // The first row of a reply is the earliest: later blocks keep it.
      if (seen.has(id)) continue
      seen.add(id)
      writes.push(
        $.state.set({ plugin: 'message-times', key: 'stamp', id }, at),
      )
    }
    if (writes.length >= 200) await Promise.all(writes.splice(0))
  }
  await Promise.all(writes)
}

async function catchUp($: EngineInterface) {
  const { transcriptPath } = await $.session.info()
  if (!transcriptPath) return
  if (reader === null || reader.path !== transcriptPath) {
    reader = {
      path: transcriptPath,
      offset: 0,
      carry: new Uint8Array(0),
      seen: new Set(),
    }
  }
  const r = reader
  for (;;) {
    let bytes: Uint8Array
    try {
      const got = await $.fs.read(r.path, {
        as: 'bytes',
        offset: r.offset,
        length: CHUNK,
      })
      bytes = bytesOf(got.base64)
    } catch {
      return // No transcript yet: the next append tries again.
    }
    if (bytes.length === 0) return
    r.offset += bytes.length
    const joined = new Uint8Array(r.carry.length + bytes.length)
    joined.set(r.carry)
    joined.set(bytes, r.carry.length)
    // Decode whole lines only, so a character cut by the chunk stays whole.
    // A line still being written waits for the next read.
    const end = joined.lastIndexOf(10) + 1
    r.carry = joined.slice(end)
    const lines = decoder.decode(joined.subarray(0, end)).split('\n')
    await record($, lines, r.seen)
    if (bytes.length < CHUNK) return
  }
}

// One read at a time, in order.
function schedule($: EngineInterface) {
  queue = queue
    .then(() => catchUp($))
    .catch(error => {
      $.ui.log(`message-times: could not read the transcript: ${String(error)}`)
    })
}

export const register: Register = on => {
  on('session.start', ($, e, next) => {
    schedule($)
    return next(e)
  })

  on('session.load', async ($, e, next) => {
    const loaded = await next(e)
    reader = null
    schedule($)
    return loaded
  })

  on('session.append', async ($, e, next) => {
    // Resolves once the row is in the transcript file.
    const kept = await next(e)
    if (e.message.type === 'user' || e.message.type === 'assistant') schedule($)
    return kept
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const at = await read($, memberOf(stamp, e))
    const row = await next(e)
    if (at === null) return row
    const { Box, Text } = $.ui.resolve(e)
    const label = format(at, await $.clock.now())

    return (
      <Box flexDirection="column">
        {row}
        <Text dimColor>{label}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!e.props.isFirstOfReply) return next(e)
    const at = await read($, memberOf(stamp, e))
    const row = await next(e)
    if (at === null) return row
    const { Box, Text } = $.ui.resolve(e)
    const label = format(at, await $.clock.now())

    return (
      <Box flexDirection="column">
        <Text dimColor>{label}</Text>
        {row}
      </Box>
    )
  })
}
