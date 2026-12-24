export function makeFilter({ status = 'ALL', query = '' } = {}) {
  const text = query.trim().toLowerCase();
  return issue => (status === 'ALL' || issue.status === status) && issue.title.toLowerCase().includes(text);
}
