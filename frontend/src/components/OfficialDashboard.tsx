import { useState, useEffect } from 'react';
import { Kanban, Clock, Sparkles, MapPin, CheckCircle, AlertTriangle, Play } from 'lucide-react';

interface Ticket {
  id: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  ai_summary: string;
  ai_confidence: number;
  reasoning: string;
  latitude: number;
  longitude: number;
  ward: string;
  country?: string;
  state?: string;
  city?: string;
  created_at: string;
  sla_deadline: string;
  resolved_at: string;
  escalation_level: number;
  image_url?: string;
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

export default function OfficialDashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isCheckingSla, setIsCheckingSla] = useState(false);
  const [slaResult, setSlaResult] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchTickets = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tickets', {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setTickets(data);
      }
    } catch (err) {
      console.error('Error fetching tickets:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTickets();
  }, []);

  const updateStatus = async (id: string, newStatus: string) => {
    setIsUpdating(true);
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const updated = await res.json();
        setTickets(tickets.map(t => t.id === id ? updated : t));
        if (selectedTicket?.id === id) {
          setSelectedTicket(updated);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdating(false);
    }
  };

  const checkSlas = async () => {
    setIsCheckingSla(true);
    setSlaResult(null);
    try {
      const res = await fetch('/api/tickets/check-escalations', {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setSlaResult(`Checked ${data.checked} tickets. Escalated ${data.escalated} overdue tickets.`);
        fetchTickets();
        setTimeout(() => setSlaResult(null), 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCheckingSla(false);
    }
  };

  // Helper: render time left relative to SLA deadline
  const renderSlaTime = (ticket: Ticket) => {
    if (ticket.status === 'resolved') {
      return <span style={{ color: 'var(--status-resolved)' }}>Resolved</span>;
    }
    const now = new Date().getTime();
    const deadline = new Date(ticket.sla_deadline).getTime();
    const diffMs = deadline - now;
    
    if (diffMs < 0) {
      return (
        <span style={{ color: 'var(--status-escalated)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 'bold' }}>
          <AlertTriangle size={14} /> Overdue by {Math.abs(Math.round(diffMs / (1000 * 60 * 60)))}h
        </span>
      );
    }
    
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));
    if (diffHours < 6) {
      return (
        <span style={{ color: 'var(--status-in_progress)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 'bold' }}>
          <Clock size={14} /> {diffHours}h remaining
        </span>
      );
    }

    return (
      <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
        <Clock size={14} /> {diffHours}h left
      </span>
    );
  };

  // Categorize tickets into Kanban columns
  const columns = [
    { title: 'Submitted', id: 'submitted', color: 'var(--status-submitted)' },
    { title: 'Assigned', id: 'assigned', color: 'var(--status-assigned)' },
    { title: 'In Progress', id: 'in_progress', color: 'var(--status-in_progress)' },
    { title: 'Resolved', id: 'resolved', color: 'var(--status-resolved)' },
    { title: 'Escalated', id: 'escalated', color: 'var(--status-escalated)' }
  ];

  const getTicketsForColumn = (columnId: string) => {
    return tickets.filter(t => t.status === columnId);
  };

  return (
    <>
      {isUpdating && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <h3 style={{ color: 'var(--primary)' }}>Updating Ticket...</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Syncing status to database.</p>
        </div>
      )}
      <div style={{ padding: '20px', maxWidth: '1600px', margin: '0 auto' }}>
        
        {/* Dashboard Header Control */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Kanban style={{ color: 'var(--primary)' }} /> Department Official Queue
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Manage civic issues, review AI classification reasoning, and update resolution progress.</p>
        </div>
        <div>
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={checkSlas} 
            disabled={isCheckingSla}
            style={{ border: '1px solid var(--status-escalated)', color: '#f87171' }}
          >
            {isCheckingSla ? 'Checking...' : 'Trigger SLA Escalate Check'}
          </button>
        </div>
      </div>

      {slaResult && (
        <div className="glass-panel" style={{ padding: '12px 20px', marginBottom: '20px', background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.2)', color: '#dc2626', fontSize: '0.9rem' }}>
          {slaResult}
        </div>
      )}

      {/* Kanban Layout */}
      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px', color: 'var(--text-muted)' }}>
          <div style={{ width: '40px', height: '40px', border: '4px solid rgba(0,0,0,0.1)', borderTop: '4px solid var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '15px' }}></div>
          <span>Loading tickets...</span>
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      ) : (
      <div className="kanban-board">
        
        {columns.map(col => {
          const colTickets = getTicketsForColumn(col.id);
          return (
            <div key={col.id} className="glass-panel kanban-col" style={{ padding: '15px', minHeight: '600px', background: '#f9fafb' }}>
              {/* Column Title */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: `2px solid ${col.color}`, paddingBottom: '8px' }}>
                <h4 style={{ color: col.color, fontSize: '0.95rem', fontWeight: 'bold' }}>{col.title}</h4>
                <span style={{ fontSize: '0.8rem', background: 'rgba(0,0,0,0.05)', padding: '2px 8px', borderRadius: '10px', color: 'var(--text-muted)' }}>
                  {colTickets.length}
                </span>
              </div>
              {/* Tickets List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {colTickets.map(ticket => (
                  <div 
                    key={ticket.id} 
                    className="glass-panel" 
                    onClick={() => setSelectedTicket(ticket)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedTicket(ticket); } }}
                    tabIndex={0}
                    role="button"
                    aria-label={`Ticket ${ticket.ai_summary}, status ${ticket.status}, severity ${ticket.severity}`}
                    style={{ 
                      padding: '12px', 
                      cursor: 'pointer', 
                      background: '#ffffff',
                      borderLeft: `3px solid ${ticket.severity === 'hazardous' ? 'var(--status-escalated)' : ticket.severity === 'major' ? 'var(--status-in_progress)' : 'var(--status-submitted)'}`
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span className={`badge badge-${ticket.category}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>{ticket.category}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: ticket.severity === 'hazardous' ? '#dc2626' : 'inherit' }}>
                        {ticket.severity}
                      </span>
                    </div>
                    {ticket.image_url && (
                      <div style={{ height: '60px', width: '100%', marginBottom: '8px', borderRadius: '6px', overflow: 'hidden' }}>
                        <img src={ticket.image_url} alt="thumbnail" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}
                    <h5 style={{ fontSize: '0.85rem', marginBottom: '4px', lineHeight: '1.3' }}>{ticket.ai_summary}</h5>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', borderTop: '1px solid var(--border-glass)', paddingTop: '6px', marginTop: '6px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--text-dark)' }}>
                        <MapPin size={10} /> {ticket.city && ticket.city !== 'Unknown' ? `${ticket.city}, ${ticket.state}` : ticket.ward}
                      </span>
                      {renderSlaTime(ticket)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Detail Overlay Sidebar */}
      {selectedTicket && (
        <div className="ticket-overlay">
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
            <h3 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              Ticket Details
            </h3>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedTicket(null)} style={{ padding: '4px 10px', fontSize: '0.8rem' }}>
              Close
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            {/* Status & Severity Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '4px' }}>CURRENT STATUS</span>
                <span className={`badge badge-${selectedTicket.status}`} style={{ fontSize: '0.85rem' }}>{selectedTicket.status.replace('_', ' ')}</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '4px' }}>SEVERITY LEVEL</span>
                <span className={`badge ${selectedTicket.severity === 'hazardous' ? 'badge-escalated' : selectedTicket.severity === 'major' ? 'badge-in_progress' : 'badge-submitted'}`} style={{ fontSize: '0.85rem' }}>{selectedTicket.severity}</span>
              </div>
            </div>

            {/* Description */}
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '4px' }}>CITIZEN DESCRIPTION</span>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', background: '#f9fafb', border: '1px solid var(--border-glass)', borderRadius: '10px', padding: '12px' }}>
                {selectedTicket.description}
              </p>
            </div>

            {/* Attached Image */}
            {selectedTicket.image_url && (
              <div style={{ marginTop: '20px', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-glass)' }}>
                <img 
                  src={selectedTicket.image_url}
                  alt="Citizen attachment" 
                  style={{ width: '100%', borderRadius: '10px', border: '1px solid var(--border-glass)' }} 
                />
              </div>
            )}

            {/* AI Reasoning (Decision Intelligence) */}
            <div className="glass-panel" style={{ padding: '15px', background: 'rgba(139, 92, 246, 0.05)', borderColor: 'rgba(139, 92, 246, 0.15)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <Sparkles size={14} style={{ color: 'var(--primary)' }} />
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--primary)' }}>Explainable AI Classification</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.8rem' }}>
                <div>
                  <span style={{ color: 'var(--text-dark)' }}>AI Summary:</span>
                  <p style={{ color: 'var(--text-main)', fontWeight: '500' }}>{selectedTicket.ai_summary}</p>
                </div>
                <div>
                  <span style={{ color: 'var(--text-dark)' }}>Confidence:</span>
                  <span style={{ color: 'var(--secondary)', marginLeft: '6px', fontWeight: 'bold' }}>{(selectedTicket.ai_confidence * 100).toFixed(0)}%</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-dark)' }}>Reasoning:</span>
                  <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>{selectedTicket.reasoning || "Triage completed without correction errors."}</p>
                </div>
              </div>
            </div>

            {/* SLA Deadline Info */}
            <div style={{ borderTop: '1px solid var(--border-glass)', borderBottom: '1px solid var(--border-glass)', padding: '12px 0', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-dark)' }}>Submitted At:</span>
                <span>{new Date(selectedTicket.created_at).toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-dark)' }}>SLA Target:</span>
                <span style={{ fontWeight: '600' }}>{new Date(selectedTicket.sla_deadline).toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-dark)' }}>SLA Status:</span>
                <span>{renderSlaTime(selectedTicket)}</span>
              </div>
              {selectedTicket.escalation_level > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--status-escalated)' }}>Escalation Level:</span>
                  <span style={{ color: 'var(--status-escalated)', fontWeight: 'bold' }}>Level {selectedTicket.escalation_level}</span>
                </div>
              )}
            </div>

            {/* GPS coordinates & Map Simulation */}
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '4px' }}>LOCATION MAP</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'rgba(0,0,0,0.02)', border: '1px solid var(--border-glass)', borderRadius: '10px', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                <MapPin size={14} style={{ color: 'var(--primary)' }} />
                <span>
                  {selectedTicket.city && selectedTicket.city !== 'Unknown' 
                    ? `${selectedTicket.city}, ${selectedTicket.state}, ${selectedTicket.country}` 
                    : selectedTicket.ward} 
                  ({selectedTicket.latitude.toFixed(4)}° N, {selectedTicket.longitude.toFixed(4)}° W)
                </span>
              </div>
              
              {/* Simulated maps dot */}
              <div style={{ width: '100%', height: '120px', borderRadius: '10px', background: '#f3f4f6', position: 'relative', border: '1px solid var(--border-glass)', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: 'radial-gradient(var(--border-glass) 1px, transparent 0)', backgroundSize: '15px 15px' }}></div>
                <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--primary)', boxShadow: '0 0 10px var(--primary)' }}></div>
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '4px' }}>Issue Marker</span>
                </div>
              </div>
            </div>

            {/* Action State transitions */}
            <div style={{ marginTop: '10px' }}>
              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-dark)', marginBottom: '8px' }}>TRANSITION STATUS</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                
                {selectedTicket.status === 'submitted' && (
                  <button type="button" className="btn btn-primary" onClick={() => updateStatus(selectedTicket.id, 'assigned')} disabled={isUpdating}>
                    {isUpdating ? <span className="spinner-small" /> : <Play size={16} />} Assign to Department
                  </button>
                )}

                {(selectedTicket.status === 'submitted' || selectedTicket.status === 'assigned') && (
                  <button type="button" className="btn btn-primary" onClick={() => updateStatus(selectedTicket.id, 'in_progress')} disabled={isUpdating}>
                    {isUpdating ? <span className="spinner-small" /> : <Play size={16} />} Start Working (In Progress)
                  </button>
                )}

                {selectedTicket.status !== 'resolved' && (
                  <button type="button" className="btn" style={{ background: 'var(--status-resolved)', color: 'white' }} onClick={() => updateStatus(selectedTicket.id, 'resolved')} disabled={isUpdating}>
                    {isUpdating ? <span className="spinner-small" /> : <CheckCircle size={16} />} Mark as Resolved
                  </button>
                )}

                {selectedTicket.status !== 'escalated' && selectedTicket.status !== 'resolved' && (
                  <button type="button" className="btn btn-danger" onClick={() => updateStatus(selectedTicket.id, 'escalated')} disabled={isUpdating}>
                    {isUpdating ? <span className="spinner-small" /> : <AlertTriangle size={16} />} Manually Escalate Ticket
                  </button>
                )}

              </div>
            </div>

          </div>
        </div>
      )}

    </div>
    </>
  );
}
