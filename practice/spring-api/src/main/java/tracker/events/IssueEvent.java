package tracker.events;

/** kind: created, changed, removed, reset. Самой заявки здесь нет: её перечитают обычным запросом. */
public record IssueEvent(String kind, String id) {}
