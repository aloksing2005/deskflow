import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Mail, 
  AlertTriangle, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Layout,
  Inbox
} from 'lucide-react';
import StatsStrip from './components/StatsStrip';
import Filters from './components/Filters';
import TicketForm from './components/TicketForm';

const STATUS_ORDER = ['open', 'in_progress', 'resolved', 'closed'];

const COLUMNS = [
  { status: 'open', label: 'open', dotClass: 'open' },
  { status: 'in_progress', label: 'in progress', dotClass: 'in_progress' },
  { status: 'resolved', label: 'resolved', dotClass: 'resolved' },
  { status: 'closed', label: 'closed', dotClass: 'closed' },
];

const API_BASE = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/tickets` 
  : window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/tickets'
    : 'https://deskflow-backend-alok.onrender.com/tickets';

export default function App() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filtering states
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  
  // UI states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [draggingCardId, setDraggingCardId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [shakingCardId, setShakingCardId] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'success', active: false });

  // Fetch tickets
  const fetchTickets = async () => {
    try {
      const res = await fetch(API_BASE);
      if (!res.ok) throw new Error('Failed to load tickets');
      const data = await res.json();
      setTickets(Array.isArray(data) ? data : data.data || []);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Could not fetch tickets. Please make sure the backend server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
    // Poll every 15s to keep age metrics & SLA targets fully updated in real-time
    const interval = setInterval(fetchTickets, 15000);
    return () => clearInterval(interval);
  }, []);

  // Helper to show custom premium toaster
  const showToast = (message, type = 'success') => {
    setToast({ message, type, active: true });
    // Keep active for 4 seconds
    setTimeout(() => {
      setToast(prev => ({ ...prev, active: false }));
    }, 4000);
  };

  // Helper to trigger card shake on invalid action
  const triggerShake = (ticketId) => {
    setShakingCardId(ticketId);
    setTimeout(() => {
      setShakingCardId(null);
    }, 400);
  };

  // Create ticket handler
  const handleCreateTicket = async (formData) => {
    try {
      const res = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Failed to submit ticket', 'error');
        return false;
      }
      showToast('Support ticket submitted successfully!');
      fetchTickets();
      setIsDrawerOpen(false);
      return true;
    } catch (err) {
      console.error(err);
      showToast('Network error while submitting ticket', 'error');
      return false;
    }
  };

  // Update status handler (via chevron click or drop)
  const updateTicketStatus = async (ticketId, targetStatus) => {
    try {
      const res = await fetch(`${API_BASE}/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: targetStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Bad transition - shake card & alert user
        triggerShake(ticketId);
        showToast(data.message || 'State transition forbidden', 'error');
        return;
      }
      showToast(`Status updated to: ${targetStatus.toUpperCase().replace('_', ' ')}`);
      fetchTickets();
    } catch (err) {
      console.error(err);
      triggerShake(ticketId);
      showToast('Failed to update status due to a connection issue', 'error');
    }
  };

  // Delete ticket handler
  const handleDeleteTicket = async (ticketId) => {
    if (!window.confirm('Are you sure you want to delete this ticket permanently?')) return;
    try {
      const res = await fetch(`${API_BASE}/${ticketId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.message || 'Failed to delete ticket', 'error');
        return;
      }
      showToast('Ticket deleted successfully');
      fetchTickets();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete ticket due to a connection issue', 'error');
    }
  };

  // Drag & drop handlers
  const handleDragStart = (e, ticket) => {
    e.dataTransfer.setData('text/plain', ticket._id);
    e.dataTransfer.setData('sourceStatus', ticket.status);
    setDraggingCardId(ticket._id);
  };

  const handleDragEnd = () => {
    setDraggingCardId(null);
  };

  const handleDragOver = (e, columnStatus) => {
    e.preventDefault();
    setDragOverColumn(columnStatus);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    const ticketId = e.dataTransfer.getData('text/plain');
    const sourceStatus = e.dataTransfer.getData('sourceStatus');
    
    if (sourceStatus === targetStatus) return;
    
    await updateTicketStatus(ticketId, targetStatus);
  };

  // Reset filters handler
  const handleResetFilters = () => {
    setPriorityFilter('all');
    setSlaFilter('all');
  };

  // Filter application
  const filteredTickets = tickets.filter(ticket => {
    if (priorityFilter !== 'all' && ticket.priority !== priorityFilter) return false;
    if (slaFilter !== 'all') {
      const isPrioritySla = ['urgent', 'high'].includes(ticket.priority);
      if (slaFilter === 'breached') {
        return isPrioritySla && ticket.slaBreached;
      }
      if (slaFilter === 'met') {
        return !ticket.slaBreached || !isPrioritySla;
      }
    }
    return true;
  });

  // SLA time remaining text formatter
  const formatSla = (ticket) => {
    if (!['urgent', 'high'].includes(ticket.priority)) return null;
    
    if (ticket.status === 'resolved' || ticket.status === 'closed') {
      return { text: ticket.slaBreached ? 'Breached' : 'Met', isBreached: ticket.slaBreached };
    }
    
    const remaining = ticket.slaRemainingMinutes;
    if (ticket.slaBreached) {
      const minOver = Math.round(Math.abs(remaining));
      let timeStr = `${minOver}m`;
      if (minOver >= 60) {
        const h = Math.floor(minOver / 60);
        const m = minOver % 60;
        timeStr = `${h}h ${m}m`;
      }
      return { text: `${timeStr} overdue`, isBreached: true };
    } else {
      const minsLeft = Math.round(remaining);
      let timeStr = `${minsLeft}m`;
      if (minsLeft >= 60) {
        const h = Math.floor(minsLeft / 60);
        const m = minsLeft % 60;
        timeStr = `${h}h ${m}m`;
      }
      return { text: `${timeStr} left`, isBreached: false };
    }
  };

  // Age text formatter
  const formatAge = (ageInMinutes) => {
    if (ageInMinutes === undefined || ageInMinutes === null) return 'Created just now';
    const mins = Math.max(0, Math.round(ageInMinutes));
    if (mins < 1) return 'Created just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div className="app-container">
      {/* Brand Header */}
      <header className="board-header">
        <div className="brand-title">
          <div className="brand-logo">
            <Layout size={24} />
          </div>
          <span>DeskFlow</span>
        </div>
        <button className="btn-primary" onClick={() => setIsDrawerOpen(true)}>
          <Plus size={18} />
          <span>Create Ticket</span>
        </button>
      </header>

      {/* Stats Summary Panel */}
      <StatsStrip tickets={tickets} />

      {/* Filter panel control */}
      <Filters 
        priorityFilter={priorityFilter} 
        setPriorityFilter={setPriorityFilter} 
        slaFilter={slaFilter} 
        setSlaFilter={setSlaFilter}
        onReset={handleResetFilters}
      />

      {/* Dashboard state messages */}
      {loading ? (
        <div className="board-message-container">
          <Loader2 className="animate-spin text-indigo-400" size={40} />
          <h3 className="board-message-title">Loading DeskFlow Board...</h3>
          <p className="board-message-desc">Gathering tickets and computing SLA countdowns.</p>
        </div>
      ) : error ? (
        <div className="board-message-container">
          <AlertCircle className="text-red-400" size={40} />
          <h3 className="board-message-title">Connection Error</h3>
          <p className="board-message-desc">{error}</p>
        </div>
      ) : (
        /* The Kanban Grid */
        <div className="board-grid">
          {COLUMNS.map((col) => {
            const columnTickets = filteredTickets.filter(t => t.status === col.status);
            return (
              <div 
                key={col.status}
                className={`board-column ${dragOverColumn === col.status ? 'drag-over' : ''}`}
                onDragOver={(e) => handleDragOver(e, col.status)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, col.status)}
              >
                <div className="column-header">
                  <div className="column-title-group">
                    <span className={`column-dot ${col.dotClass}`}></span>
                    <h2 className="column-title">{col.label}</h2>
                  </div>
                  <span className="column-badge">{columnTickets.length}</span>
                </div>
                
                <div className="cards-container">
                  {columnTickets.length === 0 ? (
                    <div className="empty-placeholder">
                      <Inbox size={20} />
                      <span>No tickets here</span>
                    </div>
                  ) : (
                    columnTickets.map((ticket) => {
                      const isShaking = shakingCardId === ticket._id;
                      const isDragging = draggingCardId === ticket._id;
                      const statusIdx = STATUS_ORDER.indexOf(ticket.status);
                      const canMoveLeft = statusIdx > 0;
                      const canMoveRight = statusIdx < STATUS_ORDER.length - 1;
                      const slaData = formatSla(ticket);
                      
                      return (
                        <div
                          key={ticket._id}
                          className={`ticket-card ${isShaking ? 'shake' : ''} ${isDragging ? 'dragging' : ''}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, ticket)}
                          onDragEnd={handleDragEnd}
                        >
                          <div className="card-header-row">
                            <span className={`priority-tag ${ticket.priority}`}>
                              {ticket.priority}
                            </span>
                            {ticket.slaBreached && ['urgent', 'high'].includes(ticket.priority) && (
                              <div className="sla-badge">
                                <AlertTriangle size={12} />
                                <span>SLA BREACHED</span>
                              </div>
                            )}
                          </div>
                          
                          <h3 className="card-subject">{ticket.subject}</h3>
                          <p className="card-desc">{ticket.description}</p>
                          
                          <div className="card-metadata">
                            <div className="meta-item">
                              <Mail size={13} />
                              <span className="meta-email">{ticket.customerEmail}</span>
                            </div>
                            <div className="meta-item">
                              <Clock size={13} />
                              <span>{formatAge(ticket.ageInMinutes)}</span>
                            </div>
                            {slaData && (
                              <div className="meta-item">
                                <AlertCircle size={13} className={slaData.isBreached ? 'text-red-400' : 'text-sky-400'} />
                                {slaData.isBreached ? (
                                  <span className="error-text">SLA Breached: {slaData.text}</span>
                                ) : (
                                  <span>SLA: {slaData.text}</span>
                                )}
                              </div>
                            )}
                          </div>
                          
                          <div className="card-actions-bar">
                            <div className="transition-buttons">
                              <button 
                                className="btn-action-arrow"
                                disabled={!canMoveLeft}
                                onClick={() => updateTicketStatus(ticket._id, STATUS_ORDER[statusIdx - 1])}
                                title="Move back"
                              >
                                <ChevronLeft size={16} />
                              </button>
                              <button 
                                className="btn-action-arrow"
                                disabled={!canMoveRight}
                                onClick={() => updateTicketStatus(ticket._id, STATUS_ORDER[statusIdx + 1])}
                                title="Move forward"
                              >
                                <ChevronRight size={16} />
                              </button>
                            </div>
                            <button 
                              className="btn-delete"
                              onClick={() => handleDeleteTicket(ticket._id)}
                              title="Delete ticket"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ticket form Drawer overlay */}
      <TicketForm 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        onSubmit={handleCreateTicket} 
      />

      {/* Premium Toast Alerts */}
      <div className={`toast ${toast.active ? 'active' : ''} ${toast.type === 'error' ? 'error' : ''}`}>
        {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
