import React from 'react';
import { 
  Inbox, 
  Play, 
  CheckCircle, 
  Archive, 
  AlertTriangle 
} from 'lucide-react';

export default function StatsStrip({ tickets }) {
  const total = tickets.length;
  const openCount = tickets.filter(t => t.status === 'open').length;
  const inProgressCount = tickets.filter(t => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter(t => t.status === 'resolved').length;
  const closedCount = tickets.filter(t => t.status === 'closed').length;
  
  // SLA Breached Count - check using the backend computed field or frontend simulation
  const slaBreachedCount = tickets.filter(t => t.slaBreached).length;

  const stats = [
    {
      label: 'Open Tickets',
      value: openCount,
      icon: <Inbox size={22} className="text-sky-400" />,
      className: '',
    },
    {
      label: 'In Progress',
      value: inProgressCount,
      icon: <Play size={22} className="text-amber-400" />,
      className: '',
    },
    {
      label: 'Resolved',
      value: resolvedCount,
      icon: <CheckCircle size={22} className="text-emerald-400" />,
      className: '',
    },
    {
      label: 'Closed',
      value: closedCount,
      icon: <Archive size={22} className="text-slate-400" />,
      className: '',
    },
    {
      label: 'SLA Breached',
      value: slaBreachedCount,
      icon: <AlertTriangle size={22} />,
      className: 'breached',
    },
  ];

  return (
    <div className="stats-strip">
      {stats.map((stat, idx) => (
        <div key={idx} className={`stat-card ${stat.className}`}>
          <div className="stat-icon">
            {stat.icon}
          </div>
          <div className="stat-info">
            <span className="stat-value">{stat.value}</span>
            <span className="stat-label">{stat.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
