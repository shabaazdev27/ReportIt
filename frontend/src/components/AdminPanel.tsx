import React, { useState, useEffect } from 'react';
import { ShieldAlert, BarChart3, AlertCircle, Database, Sparkles, RefreshCw, Terminal, Table } from 'lucide-react';

interface AnomalyAlert {
  id: string;
  ward: string;
  category: string;
  recent_count: number;
  avg_count: number;
  z_score: number;
  spike_percentage: number;
  detected_at: string;
  status: string;
}

interface TrendData {
  category: { category: string; count: string }[];
  status: { status: string; count: string }[];
  ward: { ward: string; count: string }[];
  resolutionTime: { category: string; avg_resolution_hours: string }[];
  timeline: { date_label: string; count: string }[];
}

const getAuthHeaders = (): Record<string, string> => {
  const cached = localStorage.getItem('reportit_auth_user');
  if (cached) {
    try {
      const user = JSON.parse(cached);
      if (user?.token) {
        return { 'Authorization': `Bearer ${user.token}` };
      }
    } catch {
      // ignore
    }
  }
  return {};
};

export default function AdminPanel() {
  const [trends, setTrends] = useState<TrendData | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [nlQuestion, setNlQuestion] = useState('');
  const [isNlLoading, setIsNlLoading] = useState(false);
  const [nlResult, setNlResult] = useState<{
    sql: string;
    data: Record<string, unknown>[];
    summary: string;
  } | null>(null);
  const [nlError, setNlError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = async () => {
    setIsRefreshing(true);
    try {
      const trendRes = await fetch('/api/analytics/trends', { headers: getAuthHeaders() });
      const anomalyRes = await fetch('/api/analytics/anomalies', { headers: getAuthHeaders() });
      
      if (trendRes.ok) {
        setTrends(await trendRes.json());
      }
      if (anomalyRes.ok) {
        setAnomalies(await anomalyRes.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const handleNlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlQuestion.trim()) return;

    setIsNlLoading(true);
    setNlResult(null);
    setNlError(null);

    try {
      const res = await fetch('/api/analytics/nl-query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ question: nlQuestion })
      });

      const data = await res.json();
      if (res.ok) {
        setNlResult(data);
      } else {
        setNlError(data.error || 'Failed to execute query.');
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Error executing request.';
      setNlError(errMsg);
    } finally {
      setIsNlLoading(false);
    }
  };

  // Statistics summaries
  const totalTickets = trends?.status.reduce((acc, curr) => acc + parseInt(curr.count, 10), 0) || 0;
  const unresolved = trends?.status
    .filter(s => s.status !== 'resolved')
    .reduce((acc, curr) => acc + parseInt(curr.count, 10), 0) || 0;
  const resolved = trends?.status
    .filter(s => s.status === 'resolved')
    .reduce((acc, curr) => acc + parseInt(curr.count, 10), 0) || 0;
  const escalated = trends?.status
    .filter(s => s.status === 'escalated')
    .reduce((acc, curr) => acc + parseInt(curr.count, 10), 0) || 0;

  // Custom SVG Bar Chart calculation
  const maxCategoryCount = trends?.category.reduce((max, c) => Math.max(max, parseInt(c.count, 10)), 1) || 1;

  return (
    <div style={{ padding: '20px', maxWidth: '1600px', margin: '0 auto' }}>
      
      {/* Admin header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldAlert style={{ color: 'var(--primary)' }} /> City Administrator Dashboard
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Proactive anomaly monitoring, BigQuery analytics trends, and NLP query interface.</p>
        </div>
        <button 
          type="button" 
          className="btn btn-secondary" 
          onClick={fetchData} 
          disabled={isRefreshing}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
          Refresh Data
        </button>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid" style={{ marginBottom: '25px' }}>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)', fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>TOTAL TICKETS</span>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--text-main)' }}>{totalTickets}</span>
        </div>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)', fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>ACTIVE UNRESOLVED</span>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--status-in_progress)' }}>{unresolved}</span>
        </div>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--status-resolved)' }}>{resolved}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)', fontWeight: 'bold', display: 'block', marginTop: '8px' }}>RESOLVED ISSUES</span>
        </div>
        <div className="glass-panel" style={{ padding: '20px', textAlign: 'center' }}>
          <span style={{ fontSize: '2rem', fontWeight: 'bold', color: 'var(--status-escalated)' }}>{escalated}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)', fontWeight: 'bold', display: 'block', marginTop: '8px' }}>ESCALATED (OVERDUE)</span>
        </div>
      </div>

      {/* Main Dashboard Grid */}
      <div className="admin-main-grid" style={{ marginBottom: '25px' }}>
        
        {/* Left Side: Trends & SVGs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '25px' }}>
          
          {/* Category Distribution Chart */}
          <div className="glass-panel" style={{ padding: '25px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '1.1rem' }}>
              <BarChart3 size={18} style={{ color: 'var(--primary)' }} /> Category Distribution (BigQuery Realtime)
            </h3>
            
            {trends && trends.category.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {trends.category.map(c => {
                  const percent = Math.round((parseInt(c.count, 10) / maxCategoryCount) * 100);
                  return (
                    <div key={c.category} style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                      <span style={{ width: '100px', fontSize: '0.85rem', textTransform: 'capitalize', color: 'var(--text-muted)' }}>{c.category.replace('_', ' ')}</span>
                      <div style={{ flex: 1, height: '14px', background: '#f3f4f6', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-glass)' }}>
                        <div style={{ width: `${percent}%`, height: '100%', background: 'linear-gradient(90deg, var(--primary), var(--accent-mint))', borderRadius: '6px' }}></div>
                      </div>
                      <span style={{ width: '40px', fontSize: '0.85rem', fontWeight: 'bold', textAlign: 'right' }}>{c.count}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No ticket categories populated yet. Submit reports first.</div>
            )}
          </div>

          {/* Ward Hotspots List */}
          <div className="glass-panel" style={{ padding: '25px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px', fontSize: '1.1rem' }}>
              <BarChart3 size={18} style={{ color: 'var(--secondary)' }} /> Ward Distribution
            </h3>
            {trends && trends.ward.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
                {trends.ward.map(w => (
                  <div key={w.ward} className="glass-panel" style={{ padding: '12px 20px', flex: '1 1 200px', textAlign: 'center', background: '#f9fafb' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{w.ward}</span>
                    <span style={{ display: 'block', fontSize: '1.5rem', fontWeight: 'bold', marginTop: '6px', color: 'var(--primary)' }}>{w.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No ward data.</div>
            )}
          </div>

        </div>

        {/* Right Side: Anomaly Feed */}
        <div className="glass-panel" style={{ padding: '25px', maxHeight: '530px', overflowY: 'auto' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px', fontSize: '1.1rem' }}>
            <AlertCircle size={18} style={{ color: 'var(--status-escalated)' }} /> Proactive Anomaly Alerts (BigQuery ML)
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '15px' }}>Rolling 3-day z-score calculation detects abnormal activity spikes across city wards.</p>

          {anomalies.length === 0 ? (
            <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              <p>🟢 System Normal.</p>
              <p style={{ marginTop: '5px' }}>No statistical anomalies detected in the last 3 days.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {anomalies.map(alert => (
                <div 
                  key={alert.id} 
                  className="glass-panel" 
                  style={{ 
                    padding: '12px 15px', 
                    background: alert.z_score > 1.5 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                    borderColor: alert.z_score > 1.5 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', alignItems: 'center' }}>
                    <span className="badge badge-escalated" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                      {alert.category.replace('_', ' ')}
                    </span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--status-escalated)' }}>
                      z-score: {alert.z_score}
                    </span>
                  </div>
                  <h5 style={{ fontSize: '0.85rem', marginBottom: '4px', color: 'var(--text-main)' }}>
                    {alert.ward} - Critical Volume
                  </h5>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Detected {alert.recent_count} issues (normal: {alert.avg_count} issues/day). Spike of <strong>{alert.spike_percentage}%</strong> above average!
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Bottom Area: AI Chat-to-BigQuery Widget */}
      <div className="glass-panel" style={{ padding: '30px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', fontSize: '1.15rem' }}>
          <Database size={18} style={{ color: 'var(--primary)' }} /> AI Data Assistant (Gemini NL-to-SQL over BigQuery)
        </h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
          Query the raw BigQuery tickets database using natural language. Gemini will generate and execute SQL to return the answer.
        </p>
        <form onSubmit={handleNlSubmit} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
          <label htmlFor="nl-query-input" className="sr-only" style={{ position: 'absolute', width: '1px', height: '1px', padding: '0', margin: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', border: '0' }}>Natural language query for BigQuery database</label>
          <input
            type="text"
            id="nl-query-input"
            aria-label="Natural language query for BigQuery database"
            className="form-input"
            value={nlQuestion}
            onChange={(e) => setNlQuestion(e.target.value)}
            placeholder="Try: 'Which ward has the most unresolved issues?' or 'Average confidence of potholes by ward'"
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary" disabled={isNlLoading || !nlQuestion.trim()}>
            <Sparkles size={16} />
            {isNlLoading ? 'Querying...' : 'Ask AI'}
          </button>
        </form>
        {nlError && (
          <div className="glass-panel" style={{ padding: '15px', background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.15)', color: '#dc2626', fontSize: '0.85rem' }}>
            <strong>Query Translation Error:</strong> {nlError}
          </div>
        )}

        {nlResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* AI Summary Answer */}
            <div className="glass-panel" style={{ padding: '20px', background: 'rgba(6, 182, 212, 0.04)', borderColor: 'rgba(6, 182, 212, 0.15)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <Sparkles size={16} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--primary)' }}>Gemini Explanation</span>
              </div>
              <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', lineHeight: '1.6' }}>
                {nlResult.summary}
              </p>
            </div>

            {/* Generated SQL query */}
            <div className="glass-panel" style={{ padding: '15px', background: '#1e1e24', border: '1px solid var(--border-glass)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#9ca3af' }}>
                <Terminal size={14} />
                <span style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>Generated BigQuery SQL (Explainable AI)</span>
              </div>
              <code style={{ fontSize: '0.8rem', color: '#c084fc', fontFamily: 'monospace', display: 'block', overflowX: 'auto', whiteSpace: 'pre' }}>
                {nlResult.sql}
              </code>
            </div>

            {/* Raw Data Results Table */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: 'var(--text-muted)' }}>
                <Table size={14} />
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Database Results</span>
              </div>
              
              {nlResult.data.length === 0 ? (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Query returned 0 rows.</div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid var(--border-glass)', borderRadius: '10px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#f3f4f6', borderBottom: '1px solid var(--border-glass)' }}>
                        {Object.keys(nlResult.data[0]).map(key => (
                          <th key={key} style={{ padding: '10px 15px', fontWeight: 'bold', color: 'var(--text-muted)' }}>{key}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {nlResult.data.map((row, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                          {Object.values(row).map((val: unknown, j) => (
                            <td key={j} style={{ padding: '10px 15px' }}>{val === null || val === undefined ? 'NULL' : String(val)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
