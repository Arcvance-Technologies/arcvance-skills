# Publishing to a tracker

The local files stay the master copy. Publishing only copies them out.

1. **Check** that the connection works by reading the target project. If it doesn't, keep the local files, set `trackerReady` to `no`, and tell the user what to connect.
2. **Read the project's own setup** first: issue types, required fields, labels, how it shows dependencies. Fit in with it. Don't create new types or labels without asking.
3. **Ask once, clearly**: "Create 14 tickets in Jira project MOV?" Approval of the list is not approval to publish it.
4. **Look for duplicates** by title before creating, so a run that stopped halfway can be repeated safely.
5. **Create all of them in one run**, in number order, without asking again in between. Put every section in the description: why, what, done when, connected areas, how and QA testing. Map type, priority, size, milestone and area to the tracker's own fields or labels where they exist; otherwise leave them in the text. Right after each, write its link or key in the local file's `external` field.
6. **Add links** once all exist: `needs` as "blocked by", `connects` as "relates to".
7. **Report** how many were created, with links, and any that failed, with the reason.

| Tracker | Use | Dependencies |
|---|---|---|
| GitHub | `gh issue create --title ... --body-file ...` | "Blocked by #12" in the text |
| GitLab | `glab issue create` | Linked issues if the plan has them, otherwise text |
| Jira, Linear, others | The vendor's official connected tool, found with ToolSearch | The tracker's own "blocks" link |

Check a command's options with `--help` before the first use. Write `@names` in backticks so nobody gets notified by accident. Keep secrets, private research and the ideas file's verdict out of tickets.

When work moves, update the local file first, then the tracker. If they disagree, show the user both.
