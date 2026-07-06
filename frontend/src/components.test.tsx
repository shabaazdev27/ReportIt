import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';
import CitizenPortal from './components/CitizenPortal';
import OfficialDashboard from './components/OfficialDashboard';
import AdminPanel from './components/AdminPanel';
import Login from './components/Login';

// Mock window.google accounts SDK
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).google = {
  accounts: {
    id: {
      initialize: vi.fn(),
      renderButton: vi.fn()
    }
  }
};

// Mock Lucide-react icons to avoid import/render warnings
vi.mock('lucide-react', () => ({
  Shield: () => <span data-testid="icon-shield" />,
  Users: () => <span data-testid="icon-users" />,
  Landmark: () => <span data-testid="icon-landmark" />,
  Bell: () => <span data-testid="icon-bell" />,
  Camera: () => <span data-testid="icon-camera" />,
  Mic: () => <span data-testid="icon-mic" />,
  MapPin: () => <span data-testid="icon-mappin" />,
  Sparkles: () => <span data-testid="icon-sparkles" />,
  Send: () => <span data-testid="icon-send" />,
  History: () => <span data-testid="icon-history" />,
  Kanban: () => <span data-testid="icon-kanban" />,
  Clock: () => <span data-testid="icon-clock" />,
  CheckCircle: () => <span data-testid="icon-checkcircle" />,
  AlertTriangle: () => <span data-testid="icon-alerttriangle" />,
  Play: () => <span data-testid="icon-play" />,
  ShieldAlert: () => <span data-testid="icon-shieldalert" />,
  BarChart3: () => <span data-testid="icon-barchart3" />,
  AlertCircle: () => <span data-testid="icon-alertcircle" />,
  Database: () => <span data-testid="icon-database" />,
  RefreshCw: () => <span data-testid="icon-refreshcw" />,
  Terminal: () => <span data-testid="icon-terminal" />,
  Table: () => <span data-testid="icon-table" />,
  LogOut: () => <span data-testid="icon-logout" />,
  ChevronRight: () => <span data-testid="icon-chevronright" />,
  User: () => <span data-testid="icon-user" />,
  Briefcase: () => <span data-testid="icon-briefcase" />,
  Mail: () => <span data-testid="icon-mail" />
}));

describe('ReportIt Frontend components', () => {
  beforeEach(() => {
    // Set mock user in localStorage to bypass login screen by default
    const mockUser = {
      email: 'jane.doe@gmail.com',
      name: 'Jane Doe',
      picture: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Jane',
      token: 'mock-google-token-amFuZS5kb2VAZ21haWwuY29t-12345',
      role: 'citizen' as const
    };
    localStorage.setItem('reportit_auth_user', JSON.stringify(mockUser));

    // Mock global fetch
    globalThis.fetch = vi.fn().mockImplementation((url) => {
      if (url === '/api/tickets') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: 'mock-id-1',
              category: 'pothole',
              severity: 'major',
              status: 'submitted',
              description: 'This is a mock description of a pothole',
              ai_summary: 'Mock Pothole Summary',
              ai_confidence: 0.95,
              ward: 'Ward B',
              created_at: new Date().toISOString(),
              sla_deadline: new Date(Date.now() + 48 * 3600 * 1000).toISOString()
            }
          ])
        });
      }
      if (url === '/api/analytics/trends') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            category: [{ category: 'pothole', count: '1' }],
            status: [{ status: 'submitted', count: '1' }],
            ward: [{ ward: 'Ward B', count: '1' }],
            resolutionTime: [{ category: 'pothole', avg_resolution_hours: '24' }],
            timeline: [{ date_label: '07-05', count: '1' }]
          })
        });
      }
      if (url === '/api/analytics/anomalies') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: 'alert-0',
              ward: 'Ward B',
              category: 'pothole',
              recent_count: 5,
              avg_count: 1,
              z_score: 2.5,
              spike_percentage: 400,
              detected_at: new Date().toISOString(),
              status: 'hazardous_spike'
            }
          ])
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({})
      });
    });
  });

  it('renders App correctly and allows switching role dashboards', async () => {
    render(<App />);
    
    // Default page contains logo and Citizen view text
    expect(screen.getAllByText(/Report/i).length).toBeGreaterThan(0);
    expect(screen.getByText('AI Civic Intelligence Hub')).toBeDefined();
    
    // Switch role to Official
    const officialBtn = screen.getByText(/Official/i);
    fireEvent.click(officialBtn);
    expect(screen.getByText(/Department Official Queue/i)).toBeDefined();

    // Switch role to Admin
    const adminBtn = screen.getByText(/Admin/i);
    fireEvent.click(adminBtn);
    expect(screen.getByText(/City Administrator Dashboard/i)).toBeDefined();
  });

  it('renders CitizenPortal correctly and triggers simulation presets', async () => {
    render(<CitizenPortal onTicketSubmitted={() => {}} />);
    
    expect(screen.getByText('Report a Civic Issue')).toBeDefined();
    
    // Locate and click simulation preset "Pothole"
    const potholePresetBtn = screen.getByRole('button', { name: /Pothole/i });
    fireEvent.click(potholePresetBtn);
    
    // Check if form description was set
    const textarea = screen.getByLabelText(/Describe the Issue/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('pothole');
    
  });

  it('renders OfficialDashboard queue and columns', async () => {
    render(<OfficialDashboard />);
    
    expect(screen.getByText('Department Official Queue')).toBeDefined();
    expect(screen.getByText('Trigger SLA Escalate Check')).toBeDefined();
    
    // Check for Kanban columns after loading
    await waitFor(() => {
      expect(screen.getByText('Submitted')).toBeDefined();
      expect(screen.getByText('Assigned')).toBeDefined();
      expect(screen.getByText('In Progress')).toBeDefined();
      expect(screen.getByText('Resolved')).toBeDefined();
      expect(screen.getByText('Escalated')).toBeDefined();
    });
  });

  it('renders AdminPanel KPIs and anomaly list', async () => {
    render(<AdminPanel />);
    
    expect(screen.getByText('City Administrator Dashboard')).toBeDefined();
    
    // Wait for the mock fetch data to populate
    await waitFor(() => {
      expect(screen.getByText('TOTAL TICKETS')).toBeDefined();
      expect(screen.getByText('ACTIVE UNRESOLVED')).toBeDefined();
      expect(screen.getByText('Ward B - Critical Volume')).toBeDefined();
    });
  });

  it('renders Login component correctly and handles simulated Google account chooser selection', async () => {
    // Clear localStorage to display Login screen
    localStorage.removeItem('reportit_auth_user');

    const handleLoginSuccess = vi.fn();
    render(<Login onLoginSuccess={handleLoginSuccess} />);

    expect(screen.getByText('Welcome Back')).toBeDefined();
    expect(screen.getByText('Continue with Google')).toBeDefined();

    // Click Continue with Google to open chooser popup
    const continueBtn = screen.getByText('Continue with Google');
    fireEvent.click(continueBtn);

    // Chooser modal appears
    expect(screen.getByText('Choose an account')).toBeDefined();
    
    // Pick Mark Smith (Official)
    const officialAccount = screen.getByText('Mark Smith');
    fireEvent.click(officialAccount);

    // Wait for mock authentication delay and verify onLoginSuccess trigger
    await waitFor(() => {
      expect(handleLoginSuccess).toHaveBeenCalledWith(expect.objectContaining({
        email: 'mark.smith@reportit.gov',
        name: 'Mark Smith',
        role: 'official'
      }));
    }, { timeout: 2000 });
  });
});
