export const STATUSES = [["new", "New"], ["contacted", "Contacted"], ["in_discussion", "In Discussion"], ["converted", "Converted"], ["rejected", "Rejected"], ["spam", "Spam"]] as const;
export const statusLabel = (value: string) => STATUSES.find(([v]) => v === value)?.[1] ?? value;
export const statusTone = (value: string) => ({ new: "amber", contacted: "blue", in_discussion: "blue", converted: "green", rejected: "red" } as const)[value as "new"] ?? "gray";
