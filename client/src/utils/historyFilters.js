export function filterAnalyses(analyses = [], { query = '', status = 'all' } = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return analyses.filter((item) => {
    const matchesStatus = !status || status === 'all' || item.status === status;
    if (!matchesStatus) return false;

    if (!normalizedQuery) return true;
    const label = `${item.repoOwner || ''}/${item.repoName || ''}`.toLowerCase();
    return label.includes(normalizedQuery);
  });
}
