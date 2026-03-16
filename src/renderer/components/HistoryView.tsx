import { useState, useMemo } from 'react';
import { useHistory } from '../hooks/useStore';

const PAGE_SIZE = 50;

export default function HistoryView() {
  const { history, loading, clear } = useHistory();
  const [page, setPage] = useState(0);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(history.length / PAGE_SIZE)), [history.length]);
  const pagedHistory = useMemo(() => history.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [history, page]);

  const handleClear = async () => {
    if (!confirm('Clear all expansion history? This cannot be undone.')) return;
    await clear();
    setPage(0);
  };

  if (loading) {
    return <div className="empty-state"><p>Loading history...</p></div>;
  }

  return (
    <div>
      <div className="history-header">
        <h2>Expansion History</h2>
        {history.length > 0 && (
          <button className="danger" onClick={handleClear}>
            Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="empty-state empty-state-inline">
          <h2>No history yet</h2>
          <p>Expansions will appear here as you use your shortcuts.</p>
        </div>
      ) : (
        <>
          <div className="history-summary">
            Total expansions: {history.length}
          </div>
          <table className="history-table">
            <thead>
              <tr>
                <th>Trigger</th>
                <th>Expanded Text</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {pagedHistory.map((record, index) => (
                <tr key={page * PAGE_SIZE + index}>
                  <td className="trigger-cell">{record.trigger}</td>
                  <td className="history-expansion-cell">
                    {record.expandedText}
                  </td>
                  <td className="history-time-cell">
                    {new Date(record.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {totalPages > 1 && (
            <div className="history-pagination">
              <button
                className="secondary"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="history-page-indicator">
                Page {page + 1} of {totalPages}
              </span>
              <button
                className="secondary"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
