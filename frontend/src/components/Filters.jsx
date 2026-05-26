import React from 'react';
import { Shield, Clock, RotateCcw } from 'lucide-react';

export default function Filters({ 
  priorityFilter, 
  setPriorityFilter, 
  slaFilter, 
  setSlaFilter,
  onReset 
}) {
  return (
    <div className="filters-panel">
      <div className="filters-group">
        {/* Priority Filter */}
        <div className="filter-label">
          <Shield size={14} className="text-indigo-400" />
          <span>Priority</span>
        </div>
        <select 
          className="filter-select"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {/* SLA Breach Filter */}
        <div className="filter-label">
          <Clock size={14} className="text-indigo-400" />
          <span>SLA Status</span>
        </div>
        <select 
          className="filter-select"
          value={slaFilter}
          onChange={(e) => setSlaFilter(e.target.value)}
        >
          <option value="all">All SLA Statuses</option>
          <option value="breached">SLA Breached</option>
          <option value="met">SLA Met</option>
        </select>
      </div>

      {/* Reset Filter Button */}
      {(priorityFilter !== 'all' || slaFilter !== 'all') && (
        <button className="btn-reset" onClick={onReset}>
          <RotateCcw size={14} />
          <span>Clear Filters</span>
        </button>
      )}
    </div>
  );
}
