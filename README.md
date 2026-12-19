# message-times

A Claude Code mod that shows when each chat message was sent.

Under each of your messages, and above the start of each Claude reply, it draws the date and time it was sent and the time zone it is shown in, such as `2026-12-19 21:07 GMT`: an ISO 8601 date, a 24-hour time and a short zone name, in a small, dim, monospaced font.

The times come from the session's own history file (the `.jsonl` transcript Claude Code already keeps), so they are the real save times, and they show for older messages too, including in a resumed session. The mod reads the file once in pieces when the session starts, then only the new lines as messages arrive.

## Time zone

A mod runs where the session runs, so it cannot see the time zone of the person reading the chat. By default times are shown in the time zone of the machine the session runs on; for a cloud session that is usually UTC, and the label says so (`2026-12-19 21:07 UTC`).

To show them in your own zone, set the `timeZone` option to an IANA time zone name, such as `Europe/London`, `America/New_York` or `Asia/Tokyo`. The label follows the zone and its daylight saving time: `GMT` or `BST` for London, `CET` or `CEST` for Paris, `EST` or `EDT` for New York, and an offset such as `GMT+5:30` where a zone has no short name. An unknown name falls back to the machine's zone.

Set it when installing:

```
claude plugin install message-times --marketplace henderjj/claude-mod-message-times --config timeZone=Europe/London
```

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install message-times --marketplace henderjj/claude-mod-message-times
```

Answer `y` to add the marketplace, then choose a scope.

## Cloud sessions

Each cloud session starts in a fresh container, so install the mod in the cloud environment's setup script (the environment menu in the session's title bar, then Edit, then Setup script):

```
claude plugin install message-times --marketplace henderjj/claude-mod-message-times --config timeZone=Europe/London || true
```

The command asks nothing when run from a script. `|| true` keeps a failed install (GitHub out of reach, say) from stopping the session from starting.
