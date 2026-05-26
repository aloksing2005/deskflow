import React, { useState } from 'react';
import { X, Send, AlertCircle } from 'lucide-react';

export default function TicketForm({ isOpen, onClose, onSubmit }) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [priority, setPriority] = useState('medium');
  
  // Validation errors
  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!subject.trim()) {
      newErrors.subject = 'Subject is required.';
    } else if (subject.length > 100) {
      newErrors.subject = 'Subject cannot exceed 100 characters.';
    }

    if (!description.trim()) {
      newErrors.description = 'Description is required.';
    } else if (description.length > 500) {
      newErrors.description = 'Description cannot exceed 500 characters.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!customerEmail.trim()) {
      newErrors.customerEmail = 'Customer email is required.';
    } else if (!emailRegex.test(customerEmail)) {
      newErrors.customerEmail = 'Please enter a valid email address.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit({
        subject: subject.trim(),
        description: description.trim(),
        customerEmail: customerEmail.trim(),
        priority,
      });
      // Reset form
      setSubject('');
      setDescription('');
      setCustomerEmail('');
      setPriority('medium');
      setErrors({});
    }
  };

  return (
    <div className={`drawer-overlay ${isOpen ? 'active' : ''}`} onClick={onClose}>
      <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h3 className="drawer-title">Submit Support Ticket</h3>
          <button className="btn-close-drawer" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="ticket-form" noValidate>
          {/* Email input */}
          <div className="form-group">
            <label className="form-label">Customer Email</label>
            <input 
              type="email" 
              className={`form-input ${errors.customerEmail ? 'has-error' : ''}`}
              placeholder="customer@company.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
            {errors.customerEmail && (
              <span className="error-text">{errors.customerEmail}</span>
            )}
          </div>

          {/* Subject input */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">Subject</label>
              <span style={{ fontSize: '0.75rem', color: subject.length > 100 ? '#F87171' : 'var(--text-muted)' }}>
                {subject.length}/100
              </span>
            </div>
            <input 
              type="text" 
              className={`form-input ${errors.subject ? 'has-error' : ''}`}
              placeholder="Brief summary of the issue"
              maxLength={110} // allow slightly more to test validation
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            {errors.subject && (
              <span className="error-text">{errors.subject}</span>
            )}
          </div>

          {/* Priority dropdown */}
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select 
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="low">Low (No SLA)</option>
              <option value="medium">Medium (No SLA)</option>
              <option value="high">High (4 hours SLA)</option>
              <option value="urgent">Urgent (1 hour SLA)</option>
            </select>
          </div>

          {/* Description input */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">Description</label>
              <span style={{ fontSize: '0.75rem', color: description.length > 500 ? '#F87171' : 'var(--text-muted)' }}>
                {description.length}/500
              </span>
            </div>
            <textarea 
              className={`form-textarea ${errors.description ? 'has-error' : ''}`}
              placeholder="Detailed description of the issue..."
              maxLength={520} // allow slightly more to test validation
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && (
              <span className="error-text">{errors.description}</span>
            )}
          </div>
        </form>

        <div className="form-footer">
          <button className="btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={handleSubmit}>
            <Send size={16} />
            Submit Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
