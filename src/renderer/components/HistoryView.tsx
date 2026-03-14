import { useState, useEffect } from 'react';
import { ExpansionRecord } from '../../shared/types';

export default function HistoryView() {
  const [history, setHistory] = useState<ExpansionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    const data = await window.electronAPI.getHistory();
    setHistory([...data].reverse());
    setLoading(false);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleClear = async () => {
    await window.electronAPI.clearHistory();
    setHistory([]);
  };

  if (loading) {
    return <div className="empty-state"><p>Loading history...</p></div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2>Expansion History</h2>
        {history.length > 0 && (
          <button className="danger" onClick={handleClear}>
            Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="empty-state" style={{ height: 'auto', paddingTop: 60 }}>
          <h2>No history yet</h2>
          <p>Expansions will appear here as you use your shortcuts.</p>
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 16, color: 'var(--text-secondary)' }}>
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
              {history.map((record, index) => (
                <tr key={index}>
                  <td className="trigger-cell">{record.trigger}</td>
                  <td style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {record.expandedText}
                  </td>
                  <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {new Date(record.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
