// Older tasks store a single person. Keep owner as the first selected ID.
export const assignees=t=>t.owners??[t.owner]
