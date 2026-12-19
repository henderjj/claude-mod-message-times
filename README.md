# message-times

A Claude Code mod that shows when each chat message was sent.

Under each of your messages, and above the start of each Claude reply, it draws the date and time it was sent, such as `2026-12-19 21:07`: an ISO 8601 date and a 24-hour time, in a small, dim, monospaced font.

The times come from the session's own history file (the `.jsonl` transcript Claude Code already keeps), so they are the real save times, and they show for older messages too, including in a resumed session. The mod reads the file once in pieces when the session starts, then only the new lines as messages arrive.

Times are shown in the time zone of the machine the session runs on. For a cloud session that is usually UTC.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install message-times --marketplace henderjj/claude-mod-message-times
```

Answer `y` to add the marketplace, then choose a scope.
