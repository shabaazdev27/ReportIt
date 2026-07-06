import React, { useState, useEffect } from 'react';
import { Camera, Mic, MapPin, Sparkles, Send, History, Trash2, Edit2, X } from 'lucide-react';

interface Ticket {
  id: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  ai_summary: string;
  ai_confidence: number;
  latitude: number;
  longitude: number;
  ward: string;
  country: string;
  state: string;
  city: string;
  created_at: string;
  sla_deadline: string;
  image_url?: string;
}

interface CitizenPortalProps {
  onTicketSubmitted: () => void;
}

// 3 small lightweight SVGs represented as base64 images to simulate presets
const PRESET_POTHOLE_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAABmJLR0QA/wD/AP+gvaeTAAAAI0lEQVR42u3BAQ0AAADCoPdPbQ8HFAAAAAAAAAAAAAAAAAAAeBgbYAAB7+w2aAAAAABJRU5ErkJggg==';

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

const INDIA_STATES_CITIES: Record<string, string[]> = {
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane'],
  'Karnataka': ['Bangalore', 'Mysuru', 'Hubli', 'Mangaluru'],
  'Delhi': ['New Delhi', 'Delhi'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara'],
  'Telangana': ['Hyderabad', 'Warangal'],
  'West Bengal': ['Kolkata', 'Howrah']
};

export default function CitizenPortal({ onTicketSubmitted }: CitizenPortalProps) {
  const [description, setDescription] = useState('');
  const [ward, setWard] = useState('Ward A');
  const [location, setLocation] = useState('');
  const [images, setImages] = useState<{ data: string, mime: string }[]>([]);
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          setLat(latitude);
          setLon(longitude);
          
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
            if (res.ok) {
              const data = await res.json();
              const addr = data.address || {};
              const resolvedCountry = addr.country || 'Unknown';
              const resolvedState = addr.state || 'Unknown';
              const resolvedCity = addr.city || addr.town || addr.village || 'Unknown';
              
              setCountry(resolvedCountry);
              setState(resolvedState);
              setCity(resolvedCity);
              setLocation(`${resolvedCity}, ${resolvedState}, ${resolvedCountry}`);
            } else {
              setLocation(`${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° W`);
            }
          } catch (err) {
            setLocation(`${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° W`);
          }
        },
        (err) => console.warn('Location error:', err)
      );
    }
  }, []);
  
  // Voice State
  const [isRecording, setIsRecording] = useState(false);
  
  // AI Pre-triage State
  const [isClassifying, setIsClassifying] = useState(false);
  const [aiPreview, setAiPreview] = useState<{
    category: string;
    severity: string;
    ai_summary: string;
    ai_confidence: number;
    reasoning: string;
  } | null>(null);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  
  // Citizen Tickets List
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);

  const fetchTickets = async () => {
    setIsLoadingTickets(true);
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
      setIsLoadingTickets(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTickets();
  }, []);

  const handleEdit = (ticket: Ticket) => {
    setEditingTicketId(ticket.id);
    setDescription(ticket.description);
    setWard(ticket.ward);
    setCountry(ticket.country);
    setState(ticket.state);
    setCity(ticket.city);
    setLocation(`${ticket.city}, ${ticket.state}, ${ticket.country}`);
    setLat(ticket.latitude);
    setLon(ticket.longitude);
    setImages([]);
    setAiPreview(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this report?")) return;
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        fetchTickets();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Preset quick triggers
  const applyPreset = (presetType: 'pothole' | 'water_leak' | 'garbage' | 'streetlight' | 'fallen_tree' | 'stray_animals' | 'drainage' | 'noise') => {
    setAiPreview(null);
    if (presetType === 'pothole') {
      setDescription('Deep pothole on the main road at Oak Avenue near the school. Cars are forced to swerve into the opposite lane to avoid it, creating a dangerous traffic hazard.');
      setWard('Ward B');
      setImages([{ data: PRESET_POTHOLE_BASE64, mime: 'image/png' }]);
    } else if (presetType === 'water_leak') {
      setDescription('A municipal water pipe appears to have burst under the pavement on Pine Street. Clean drinking water is gushing out rapidly and flooding the sidewalk and road.');
      setWard('Ward C');
      setImages([]);
    } else if (presetType === 'garbage') {
      setDescription('Large quantities of household waste, plastic bags, and discarded electronics have been illegally dumped in the park play area. It smells bad and is attracting stray dogs.');
      setWard('Ward A');
      setImages([]);
    } else if (presetType === 'streetlight') {
      setDescription('Multiple streetlights are not working along the pedestrian walkway on Maple Street, making it completely dark and unsafe for walking at night.');
      setWard('Ward D');
      setImages([]);
    } else if (presetType === 'fallen_tree') {
      setDescription('A large tree branch has broken off and fallen across the residential road after the recent storm, completely blocking vehicle access.');
      setWard('Ward B');
      setImages([]);
    } else if (presetType === 'stray_animals') {
      setDescription('A pack of aggressive stray dogs has been roaming near the community center, causing concern for the safety of children playing nearby.');
      setWard('Ward E');
      setImages([]);
    } else if (presetType === 'drainage') {
      setDescription('The stormwater drain is severely clogged with debris and plastic waste, causing water to overflow and flood the adjacent street during light rain.');
      setWard('Ward C');
      setImages([]);
    } else if (presetType === 'noise') {
      setDescription('Loud construction noise and heavy machinery operating late at night in a residential zone, disturbing the peace and violating local noise ordinances.');
      setWard('Ward A');
      setImages([]);
    }
  };

  // Real Voice Transcription via Web Speech API
  const startVoiceSimulation = () => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in your browser.");
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsRecording(true);
      setAiPreview(null);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setDescription(prev => prev + (prev ? ' ' : '') + transcript);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.start();
  };

  // Handle Real Image Upload
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (images.length + files.length > 4) {
      alert("You can only upload a maximum of 4 images.");
      return;
    }
    
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        setImages(prev => [...prev, { data: base64String, mime: file.type }]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Trigger Gemini AI Pre-triage
  const runAiPreTriage = async () => {
    if (!description.trim() && images.length === 0) return;
    setIsClassifying(true);
    setAiPreview(null);

    try {
      const res = await fetch('/api/classify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({
          description,
          image: images.length > 0 ? images[0].data : null,
          imageMime: images.length > 0 ? images[0].mime : null
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiPreview(data);
      } else {
        console.error('Classification failed');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsClassifying(false);
    }
  };

  // Submit Ticket
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    setIsSubmitting(true);
    
    // If AI preview is not run yet, run it or use defaults
    let finalAiData = aiPreview;
    if (!finalAiData) {
      try {
        const res = await fetch('/api/classify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders()
          },
          body: JSON.stringify({ 
            description, 
            image: images.length > 0 ? images[0].data : null, 
            imageMime: images.length > 0 ? images[0].mime : null 
          })
        });
        if (res.ok) {
          finalAiData = await res.json();
        }
      } catch (err) {
        console.error(err);
      }
    }

    const payload = {
      description,
      ward,
      country: country || 'Unknown',
      state: state || 'Unknown',
      city: city || 'Unknown',
      latitude: lat !== null ? lat : 37.7749 + (Math.random() - 0.5) * 0.02,
      longitude: lon !== null ? lon : -122.4194 + (Math.random() - 0.5) * 0.02,
      category: finalAiData?.category || 'other',
      severity: finalAiData?.severity || 'minor',
      ai_summary: finalAiData?.ai_summary || description.substring(0, 50) + '...',
      ai_confidence: finalAiData?.ai_confidence || 0.8,
      image_url: images.length > 0 ? `data:${images[0].mime};base64,${images[0].data}` : '',
      image_urls: images.map(img => `data:${img.mime};base64,${img.data}`),
    };

    try {
      const isEditing = editingTicketId !== null;
      const url = isEditing ? `/api/tickets/${editingTicketId}` : '/api/tickets';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setDescription('');
        setImages([]);
        setAiPreview(null);
        setEditingTicketId(null);
        fetchTickets();
        onTicketSubmitted();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {isSubmitting && (
        <div className="loading-overlay">
          <div className="loading-spinner"></div>
          <h3 style={{ color: 'var(--primary)' }}>Submitting Report...</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Please wait while we process your civic issue.</p>
        </div>
      )}
      <div className="grid-2" style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
        
        {/* 1. Ticket Form Column */}
      <div className="glass-panel" style={{ padding: '30px' }}>
        <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Sparkles style={{ color: 'var(--primary)' }} /> {editingTicketId ? 'Edit Civic Issue Report' : 'Report a Civic Issue'}
        </h2>

        {/* Preset Triggers */}
        <div style={{ marginBottom: '20px' }}>
          <span className="form-label">Simulation Presets:</span>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '5px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('pothole')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🕳️ Pothole
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('water_leak')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              💧 Water Leak
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('garbage')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🗑️ Garbage
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('streetlight')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              💡 Streetlight
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('fallen_tree')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🌳 Fallen Tree
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('stray_animals')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🐕 Stray Animals
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('drainage')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🌊 Drainage
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('noise')} style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🔊 Noise
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Issue Description */}
          <div className="form-group">
            <label className="form-label" htmlFor="desc-input">Describe the Issue:</label>
            <textarea
              id="desc-input"
              className="form-textarea"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide a detailed description of the pothole, water leak, etc. or use a preset..."
              required
            />
          </div>

          {/* Premium Location Details Panel */}
          <div className="form-group" style={{ background: 'rgba(0, 146, 90, 0.03)', border: '1px solid var(--border-glass)', borderRadius: '16px', padding: '24px', marginBottom: '25px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <div style={{ background: 'var(--primary)', color: 'white', padding: '8px', borderRadius: '10px', display: 'flex' }}>
                <MapPin size={20} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Incident Location</h3>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              
              {/* Exact GPS / Address (Full Width Focus) */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }}>
                <label className="form-label" htmlFor="location-input" style={{ fontSize: '0.85rem', marginBottom: '6px', fontWeight: 500 }}>Precise Location / Coordinates</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', background: '#ffffff', border: '1px solid rgba(0, 0, 0, 0.08)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
                  <MapPin style={{ color: 'var(--primary)' }} size={18} />
                  <input
                    id="location-input"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={location ? location : "Fetching precise location via GPS..."}
                    style={{
                      flex: 1,
                      border: 'none',
                      background: 'transparent',
                      outline: 'none',
                      fontSize: '0.95rem',
                      color: 'var(--text-main)',
                    }}
                  />
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={12} style={{ color: 'var(--secondary)' }}/> 
                  <span>Auto-populated via secure device GPS</span>
                </p>
              </div>

              {/* Country, State, City, Ward (Auto-fit Grid) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '20px' }}>
                <div>
                  <label className="form-label" htmlFor="country-select" style={{ fontSize: '0.85rem', marginBottom: '6px', fontWeight: 500 }}>Country</label>
                  <select id="country-select" className="form-select" value={country} onChange={(e) => {
                    setCountry(e.target.value);
                    setState('');
                    setCity('');
                  }} style={{ padding: '12px 14px', fontSize: '0.95rem', borderRadius: '10px', width: '100%', cursor: 'pointer' }}>
                    <option value="">Select Country</option>
                    <option value="India">India</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="state-select" style={{ fontSize: '0.85rem', marginBottom: '6px', fontWeight: 500 }}>State / Region</label>
                  <select id="state-select" className="form-select" value={state} onChange={(e) => {
                    setState(e.target.value);
                    setCity('');
                  }} style={{ padding: '12px 14px', fontSize: '0.95rem', borderRadius: '10px', width: '100%', cursor: 'pointer' }}>
                    <option value="">Select State</option>
                    {Object.keys(INDIA_STATES_CITIES).map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                    {state && !Object.keys(INDIA_STATES_CITIES).includes(state) && (
                      <option value={state}>{state}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="city-select" style={{ fontSize: '0.85rem', marginBottom: '6px', fontWeight: 500 }}>City</label>
                  <select id="city-select" className="form-select" value={city} onChange={(e) => setCity(e.target.value)} style={{ padding: '12px 14px', fontSize: '0.95rem', borderRadius: '10px', width: '100%', cursor: 'pointer' }}>
                    <option value="">Select City</option>
                    {(INDIA_STATES_CITIES[state] || []).map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                    {city && !(INDIA_STATES_CITIES[state] || []).includes(city) && (
                      <option value={city}>{city}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="ward-select" style={{ fontSize: '0.85rem', marginBottom: '6px', fontWeight: 500 }}>Ward</label>
                  <select id="ward-select" className="form-select" value={ward} onChange={(e) => setWard(e.target.value)} style={{ padding: '12px 14px', fontSize: '0.95rem', borderRadius: '10px', width: '100%', cursor: 'pointer' }}>
                    <option value="">Select Ward</option>
                    <option value="Ward A">Ward A</option>
                    <option value="Ward B">Ward B</option>
                    <option value="Ward C">Ward C</option>
                    <option value="Ward D">Ward D</option>
                    <option value="Ward E">Ward E</option>
                  </select>
                </div>
              </div>

            </div>
          </div>
          {/* Multimodal Attachments */}
          <div style={{ display: 'flex', gap: '15px', marginBottom: '25px', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Camera / Image Upload */}
            <label 
              htmlFor="image-upload" 
              className="btn btn-secondary" 
              style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <Camera size={18} />
              <span>{images.length > 0 ? `Add More Photos (${images.length}/4)` : 'Attach Photo'}</span>
            </label>
            <input 
              id="image-upload" 
              type="file" 
              accept="image/*" 
              multiple
              onChange={handleImageChange} 
              style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                padding: '0',
                margin: '-1px',
                overflow: 'hidden',
                clip: 'rect(0, 0, 0, 0)',
                border: '0'
              }} 
            />

            {/* Voice Recording */}
            <button
              type="button"
              className={`btn ${isRecording ? 'btn-danger' : 'btn-secondary'}`}
              onClick={startVoiceSimulation}
              disabled={isRecording}
              aria-label="Report via voice recording"
            >
              <Mic size={18} className={isRecording ? 'animate-pulse' : ''} />
              <span>{isRecording ? 'Listening...' : 'Voice Report'}</span>
            </button>

            {/* Image Previews */}
            <div style={{ display: 'flex', gap: '10px' }}>
              {images.map((img, idx) => (
                <div key={idx} style={{ position: 'relative' }}>
                  <img 
                    src={`data:${img.mime};base64,${img.data}`} 
                    alt={`Attachment preview ${idx + 1}`} 
                    style={{ height: '48px', width: '48px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border-glass)' }} 
                  />
                  <button
                    type="button"
                    onClick={() => setImages(prev => prev.filter((_, i) => i !== idx))}
                    style={{
                      position: 'absolute',
                      top: '-6px',
                      right: '-6px',
                      background: 'white',
                      border: '1px solid #ccc',
                      borderRadius: '50%',
                      width: '16px',
                      height: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      fontSize: '10px',
                      color: 'red'
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
          {/* AI Pre-Triage Panel */}
          {description.trim().length > 5 && (
            <div className="glass-panel" style={{ padding: '20px', marginBottom: '25px', background: 'rgba(139, 92, 246, 0.05)', borderColor: 'rgba(139, 92, 246, 0.15)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                  <Sparkles size={16} style={{ color: 'var(--primary)' }} /> Live AI Pre-Triage
                </h4>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={runAiPreTriage}
                  disabled={isClassifying}
                  style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '6px' }}
                >
                  {isClassifying ? 'Analyzing...' : 'Analyze Now'}
                </button>
              </div>

              {isClassifying && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)' }}>
                  <div className="spinner"></div>
                  <span style={{ fontSize: '0.85rem' }}>Gemini is reviewing description & attachments...</span>
                </div>
              )}

              {aiPreview && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', gap: '15px' }}>
                    <div>
                      <span style={{ color: 'var(--text-dark)' }}>Category:</span>
                      <div style={{ marginTop: '2px' }}>
                        <span className={`badge badge-${aiPreview.category}`}>{aiPreview.category}</span>
                      </div>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-dark)' }}>Severity:</span>
                      <div style={{ marginTop: '2px' }}>
                        <span className={`badge badge-${aiPreview.severity === 'hazardous' ? 'escalated' : aiPreview.severity === 'major' ? 'in_progress' : 'submitted'}`}>
                          {aiPreview.severity}
                        </span>
                      </div>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-dark)' }}>Confidence:</span>
                      <div style={{ marginTop: '2px', fontWeight: 'bold', color: 'var(--secondary)' }}>
                        {(aiPreview.ai_confidence * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-dark)' }}>AI Summary:</span>
                    <p style={{ color: 'var(--text-main)', marginTop: '2px' }}>{aiPreview.ai_summary}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-dark)' }}>Explainable Reasoning:</span>
                    <p style={{ color: 'var(--text-muted)', marginTop: '2px', fontStyle: 'italic' }}>{aiPreview.reasoning}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Form Actions */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting || !description.trim()}
              style={{ flex: 1 }}
            >
              {isSubmitting ? <span className="spinner-small" /> : <Send size={18} />}
              <span>{isSubmitting ? (editingTicketId ? 'Updating Report...' : 'Submitting Report...') : (editingTicketId ? 'Update Report' : 'Submit Report')}</span>
            </button>
            {editingTicketId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingTicketId(null);
                  setDescription('');
                  setImages([]);
                  setAiPreview(null);
                }}
              >
                <X size={18} /> Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* 2. Citizens History Column */}
      <div className="glass-panel" style={{ padding: '30px', maxHeight: '700px', overflowY: 'auto' }}>
        <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <History style={{ color: 'var(--secondary)' }} /> My Submitted Reports
        </h2>

        {isLoadingTickets ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            <div style={{ width: '30px', height: '30px', border: '3px solid rgba(0,0,0,0.1)', borderTop: '3px solid var(--secondary)', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '10px' }}></div>
            <span style={{ fontSize: '0.85rem' }}>Loading your reports...</span>
          </div>
        ) : tickets.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
            <p>You haven't submitted any civic issue reports yet.</p>
            <p style={{ fontSize: '0.85rem', marginTop: '10px' }}>Fill out the form to report potholes, streetlights, leaks, or garbage.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {tickets.map((t) => (
              <div key={t.id} className="glass-panel" style={{ padding: '15px', background: '#f9fafb', display: 'flex', gap: '15px' }}>
                {t.image_url && (
                  <div style={{ flexShrink: 0, width: '80px', height: '80px', borderRadius: '8px', overflow: 'hidden' }}>
                    <img src={t.image_url} alt="Report attachment" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <div>
                      <span className={`badge badge-${t.category}`} style={{ marginRight: '8px' }}>{t.category}</span>
                      <span className={`badge badge-${t.status}`}>{t.status.replace('_', ' ')}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dark)' }}>
                        {new Date(t.created_at).toLocaleDateString()}
                      </span>
                      <button type="button" onClick={() => handleEdit(t)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', padding: 0 }} title="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button type="button" onClick={() => handleDelete(t.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', padding: 0 }} title="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <h4 style={{ fontSize: '0.95rem', marginBottom: '6px' }}>{t.ai_summary}</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '10px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {t.description}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', borderTop: '1px solid var(--border-glass)', paddingTop: '8px' }}>
                    <span style={{ color: 'var(--text-dark)' }}>SLA Target:</span>
                    <span style={{ color: 'var(--text-muted)' }}>{new Date(t.sla_deadline).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
    </>
  );
}
