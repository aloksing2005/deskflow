const mongoose = require('mongoose');

const TicketSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    customerEmail: {
      type: String,
      required: [true, 'Customer email is required'],
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email address'],
    },
    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: ['low', 'medium', 'high', 'urgent'],
        message: 'Priority must be low, medium, high, or urgent',
      },
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: ['open', 'in_progress', 'resolved', 'closed'],
        message: 'Status must be open, in_progress, resolved, or closed',
      },
      default: 'open',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for ageMinutes
TicketSchema.virtual('ageMinutes').get(function () {
  // If the status is resolved or closed, we stop the age growth at resolvedAt
  // We use resolvedAt if present; if resolvedAt isn't set (e.g. legacy data or edge case), we fallback to now.
  const referenceTime = (this.status === 'resolved' || this.status === 'closed') && this.resolvedAt
    ? this.resolvedAt
    : new Date();
  
  const diffMs = referenceTime - this.createdAt;
  return Math.max(0, Math.floor(diffMs / 60000));
});

// Virtual for slaBreached
TicketSchema.virtual('slaBreached').get(function () {
  const slaTargets = {
    urgent: 60,      // 1 hour
    high: 240,       // 4 hours
    medium: 1440,    // 24 hours
    low: 4320,       // 72 hours
  };

  const targetMinutes = slaTargets[this.priority] || 4320;
  const age = this.ageMinutes;
  
  return age > targetMinutes;
});

// Virtual for ageInMinutes
TicketSchema.virtual('ageInMinutes').get(function () {
  return this.ageMinutes;
});

// Virtual for slaRemainingMinutes
TicketSchema.virtual('slaRemainingMinutes').get(function () {
  const slaTargets = {
    urgent: 60,      // 1 hour
    high: 240,       // 4 hours
    medium: 1440,    // 24 hours
    low: 4320,       // 72 hours
  };
  const targetMinutes = slaTargets[this.priority] || 4320;
  return targetMinutes - this.ageMinutes;
});

module.exports = mongoose.model('Ticket', TicketSchema);

