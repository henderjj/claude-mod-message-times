# message-times

A Claude Code mod that shows when each chat message was sent.

Under each of your messages, and above the start of each Claude reply, it draws a small dim time such as `3:42 PM`. Messages from an earlier day also show the date.

The times come from the session's own history file (the `.jsonl` transcript Claude Code already keeps), so they are the real save times, and they show for older messages too, including in a resumed session. The mod reads the file once in pieces when the session starts, then only the new lines as messages arrive.

Times are shown in the time zone of the machine the session runs on. For a cloud session that is usually UTC.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install message-times --marketplace henderjj/claude-mod-message-times
```

Answer `y` to add the marketplace, then choose a scope.
