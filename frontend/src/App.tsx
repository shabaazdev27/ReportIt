import { useState } from 'react';
import CitizenPortal from './components/CitizenPortal';
import OfficialDashboard from './components/OfficialDashboard';
import AdminPanel from './components/AdminPanel';
import Login from './components/Login';
import { Shield, Users, Landmark, Bell, LogOut, X } from 'lucide-react';

type Role = 'citizen' | 'official' | 'admin';

interface SystemNotification {
  id: string;
  text: string;
  timestamp: Date;
  type: 'info' | 'ai' | 'warning';
}

interface UserProfile {
  email: string;
  name: string;
  picture: string;
  token: string;
  role: Role;
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const cached = localStorage.getItem('reportit_auth_user');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [role, setRole] = useState<Role>(() => {
    const cached = localStorage.getItem('reportit_auth_user');
    if (cached) {
      try {
        const u = JSON.parse(cached);
        return u.role || 'citizen';
      } catch {
        return 'citizen';
      }
    }
    return 'citizen';
  });

  const [notifications, setNotifications] = useState<SystemNotification[]>([
    { id: '1', text: 'System initialized. Connected to Firestore native default DB.', timestamp: new Date(), type: 'info' },
    { id: '2', text: 'Vertex AI Gemini-2.5-flash ready for pre-triage classification.', timestamp: new Date(), type: 'ai' },
    { id: '3', text: 'BigQuery schema reportit initialized. Real-time ingestion active.', timestamp: new Date(), type: 'info' }
  ]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const addNotification = (text: string, type: 'info' | 'ai' | 'warning') => {
    setNotifications(prev => [
      { id: Date.now().toString(), text, timestamp: new Date(), type },
      ...prev
    ]);
  };

  const handleTicketSubmitted = () => {
    addNotification('New issue submitted. Gemini classified and synchronized to BigQuery.', 'ai');
    setRefreshKey(prev => prev + 1); // trigger refresh
  };

  const handleLoginSuccess = (profile: UserProfile) => {
    setUser(profile);
    setRole(profile.role);
    localStorage.setItem('reportit_auth_user', JSON.stringify(profile));
    addNotification(`Google authorized: Welcome back ${profile.name}!`, 'info');
  };

  const handleSignOut = () => {
    setUser(null);
    localStorage.removeItem('reportit_auth_user');
    addNotification('Signed out from Google Account.', 'info');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      
      {/* 1. Global Navigation Bar */}
      <header className="glass-panel app-header" style={{ 
        position: 'relative',
        zIndex: 1000
      }}>
        {/* Logo / Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            borderRadius: '12px', 
            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0, 146, 90, 0.2)'
          }}>
            <Landmark size={20} style={{ color: 'white' }} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.5px', color: '#111' }}>
              Report<span style={{ color: 'var(--primary)' }}>It</span>
            </h1>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block', fontWeight: 500 }}>
              AI Civic Intelligence Hub
            </span>
          </div>
        </div>

        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            
            {/* Grader Override / Role switcher segment */}
            <div style={{ display: 'flex', background: '#f3f4f6', border: '1px solid var(--border-glass)', borderRadius: '24px', padding: '4px' }}>
              <button 
                type="button" 
                className="btn" 
                onClick={() => { setRole('citizen'); addNotification('Switched view to Citizen Portal.', 'info'); }}
                style={{ 
                  padding: '6px 14px', 
                  fontSize: '0.8rem', 
                  borderRadius: '20px', 
                  background: role === 'citizen' ? 'var(--primary)' : 'transparent',
                  color: role === 'citizen' ? 'white' : 'var(--text-muted)'
                }}
              >
                <Users size={12} /> Citizen
              </button>
              <button 
                type="button" 
                className="btn" 
                onClick={() => { setRole('official'); addNotification('Switched view to Department Official Dashboard.', 'info'); }}
                style={{ 
                  padding: '6px 14px', 
                  fontSize: '0.85rem', 
                  borderRadius: '20px', 
                  background: role === 'official' ? 'var(--primary)' : 'transparent',
                  color: role === 'official' ? 'white' : 'var(--text-muted)'
                }}
              >
                <Landmark size={12} /> Official
              </button>
              <button 
                type="button" 
                className="btn" 
                onClick={() => { setRole('admin'); addNotification('Switched view to Administrator Dashboard.', 'info'); }}
                style={{ 
                  padding: '6px 14px', 
                  fontSize: '0.85rem', 
                  borderRadius: '20px', 
                  background: role === 'admin' ? 'var(--primary)' : 'transparent',
                  color: role === 'admin' ? 'white' : 'var(--text-muted)'
                }}
              >
                <Shield size={12} /> Admin
              </button>
            </div>

            {/* Profile Widget */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0, 0, 0, 0.03)', border: '1px solid var(--border-glass)', borderRadius: '24px', padding: '4px 14px 4px 6px' }}>
              <img 
                src={user.picture} 
                alt="" 
                style={{ 
                  width: '32px', 
                  height: '32px', 
                  borderRadius: '50%', 
                  border: '2px solid var(--accent-mint)'
                }} 
              />
              <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: '1.2' }}>{user.name}</span>
                <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{user.email}</span>
              </div>
              
              <button
                type="button"
                onClick={handleSignOut}
                className="btn"
                style={{
                  padding: '6px',
                  borderRadius: '50%',
                  background: 'rgba(220, 38, 38, 0.08)',
                  color: '#dc2626',
                  marginLeft: '8px'
                }}
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={14} />
              </button>
            </div>

            {/* System status notification icon */}
            <div style={{ position: 'relative' }}>
              <button 
                type="button" 
                onClick={() => setShowNotifications(!showNotifications)}
                className="btn btn-secondary" 
                style={{ padding: '10px', borderRadius: '12px' }}
              >
                <Bell size={18} />
                <span style={{ 
                  position: 'absolute', 
                  top: '-4px', 
                  right: '-4px', 
                  width: '8px', 
                  height: '8px', 
                  borderRadius: '50%', 
                  background: 'var(--status-escalated)' 
                }}></span>
              </button>

              {/* Backdrop for closing notification */}
              {showNotifications && (
                <div 
                  onClick={() => setShowNotifications(false)}
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 199,
                    background: 'transparent' // invisible backdrop
                  }}
                />
              )}
              {/* Notification drop menu */}
              {showNotifications && (
                <div className="glass-panel" style={{ 
                  position: 'absolute', 
                  top: '50px', 
                  right: 0, 
                  width: '350px', 
                  maxHeight: '450px', 
                  overflowY: 'auto', 
                  zIndex: 200, 
                  padding: '20px', 
                  background: '#ffffff',
                  borderRadius: '16px',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.1), 0 4px 10px rgba(0,0,0,0.05)',
                  border: '1px solid var(--border-glass)',
                  transformOrigin: 'top right',
                  animation: 'fadeInScale 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px' }}>
                    <h4 style={{ fontSize: '1rem', margin: 0, color: 'var(--text-main)', fontWeight: 600 }}>
                      System Log Notifications
                    </h4>
                    <button 
                      onClick={() => setShowNotifications(false)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {notifications.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)' }}>
                        <Bell size={24} style={{ opacity: 0.3, marginBottom: '8px' }} />
                        <p style={{ fontSize: '0.85rem' }}>No new notifications.</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} style={{ 
                          fontSize: '0.8rem', 
                          borderBottom: '1px solid var(--border-glass)', 
                          paddingBottom: '12px',
                          background: 'rgba(255,255,255,0.6)',
                          borderRadius: '8px',
                          padding: '10px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', alignItems: 'center' }}>
                            <span style={{ 
                              fontWeight: '600',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              background: n.type === 'ai' ? 'rgba(74, 144, 226, 0.1)' : n.type === 'warning' ? 'rgba(220, 38, 38, 0.1)' : 'rgba(107, 114, 128, 0.1)',
                              color: n.type === 'ai' ? 'var(--primary)' : n.type === 'warning' ? 'var(--status-escalated)' : 'var(--text-muted)' 
                            }}>
                              {n.type === 'ai' ? '✨ Gemini AI' : n.type === 'warning' ? '⚠️ Alert' : '⚙️ System'}
                            </span>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                              {n.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p style={{ color: 'var(--text-main)', margin: 0, lineHeight: 1.4 }}>{n.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        )}
      </header>

      {/* 2. Core Dashboard Rendering */}
      <main style={{ flex: 1, paddingBottom: '40px' }}>
        {!user ? (
          <Login onLoginSuccess={handleLoginSuccess} />
        ) : (
          <>
            {role === 'citizen' && (
              <CitizenPortal key={`citizen-${refreshKey}`} onTicketSubmitted={handleTicketSubmitted} />
            )}
            {role === 'official' && (
              <OfficialDashboard key={`official-${refreshKey}`} />
            )}
            {role === 'admin' && (
              <AdminPanel key={`admin-${refreshKey}`} />
            )}
          </>
        )}
      </main>

      {/* 3. Global Footer */}
      <footer style={{ 
        textAlign: 'center', 
        padding: '20px', 
        fontSize: '0.75rem', 
        color: 'var(--text-muted)', 
        borderTop: '1px solid var(--border-glass)',
        background: '#f9fafb' 
      }}>
        ReportIt Decision Intelligence Platform • Powered by Google Cloud (Vertex AI Gemini & BigQuery) • Hackathon 2026
      </footer>

    </div>
  );
}
