const Ticket = require('../models/Ticket');

// Helper to check valid email
const isValidEmail = (email) => {
  const re = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
  return re.test(String(email).toLowerCase());
};

// Map status to integer indices to easily validate transitions
const STATUS_INDEX = {
  open: 0,
  in_progress: 1,
  resolved: 2,
  closed: 3,
};

const ALLOWED_STATUSES = Object.keys(STATUS_INDEX);
const ALLOWED_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// @desc    Create a new ticket
// @route   POST /tickets
// @access  Public
exports.createTicket = async (req, res) => {
  try {
    const { subject, description, customerEmail, priority } = req.body;

    // Inline fields validation
    const errors = {};
    if (!subject || !subject.trim()) {
      errors.subject = 'Subject is required';
    }
    if (!description || !description.trim()) {
      errors.description = 'Description is required';
    }
    if (!customerEmail || !customerEmail.trim()) {
      errors.customerEmail = 'Customer email is required';
    } else if (!isValidEmail(customerEmail)) {
      errors.customerEmail = 'Please provide a valid email address';
    }
    if (!priority) {
      errors.priority = 'Priority is required';
    } else if (!ALLOWED_PRIORITIES.includes(priority)) {
      errors.priority = 'Priority must be low, medium, high, or urgent';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    // Default status to 'open'
    const ticket = new Ticket({
      subject,
      description,
      customerEmail,
      priority,
      status: 'open',
    });

    await ticket.save();

    res.status(201).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error occurred while creating ticket',
      error: error.message,
    });
  }
};

// @desc    Get tickets with optional combinable filters (status, priority, breached)
// @route   GET /tickets
// @access  Public
exports.getTickets = async (req, res) => {
  try {
    const { status, priority, breached } = req.query;

    const mongoQuery = {};

    if (status) {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status filter. Must be one of: ${ALLOWED_STATUSES.join(', ')}`,
        });
      }
      mongoQuery.status = status;
    }

    if (priority) {
      if (!ALLOWED_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: `Invalid priority filter. Must be one of: ${ALLOWED_PRIORITIES.join(', ')}`,
        });
      }
      mongoQuery.priority = priority;
    }

    // Fetch matching tickets
    let tickets = await Ticket.find(mongoQuery).sort({ createdAt: -1 });

    // Handle 'breached' virtual filter in memory
    if (breached !== undefined) {
      const isBreachedFilter = breached === 'true';
      tickets = tickets.filter(ticket => ticket.slaBreached === isBreachedFilter);
    }

    res.status(200).json({
      success: true,
      count: tickets.length,
      data: tickets,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error occurred while fetching tickets',
      error: error.message,
    });
  }
};

// @desc    Update a ticket (change status with strict state machine rules)
// @route   PATCH /tickets/:id
// @access  Public
exports.updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, subject, description, priority, customerEmail } = req.body;

    const ticket = await Ticket.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Inline field validation for other fields if updated
    const errors = {};
    if (subject !== undefined && !subject.trim()) {
      errors.subject = 'Subject cannot be empty';
    }
    if (description !== undefined && !description.trim()) {
      errors.description = 'Description cannot be empty';
    }
    if (customerEmail !== undefined) {
      if (!customerEmail.trim()) {
        errors.customerEmail = 'Customer email cannot be empty';
      } else if (!isValidEmail(customerEmail)) {
        errors.customerEmail = 'Please provide a valid email address';
      }
    }
    if (priority !== undefined && !ALLOWED_PRIORITIES.includes(priority)) {
      errors.priority = 'Priority must be low, medium, high, or urgent';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    // Enforce transition rules if status is being updated
    if (status !== undefined) {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status. Must be one of: ${ALLOWED_STATUSES.join(', ')}`,
        });
      }

      const currentStatus = ticket.status;
      const newStatus = status;

      if (currentStatus !== newStatus) {
        const i1 = STATUS_INDEX[currentStatus];
        const i2 = STATUS_INDEX[newStatus];

        if (i2 > i1) {
          // Forward transition
          if (i2 - i1 !== 1) {
            return res.status(400).json({
              success: false,
              message: `Invalid status transition: Skipping statuses is not allowed. Cannot move directly from '${currentStatus}' to '${newStatus}'.`,
            });
          }
        } else {
          // Backward transition
          if (i1 - i2 !== 1) {
            return res.status(400).json({
              success: false,
              message: `Invalid status transition: Demoting status is allowed only one step at a time. Cannot move from '${currentStatus}' to '${newStatus}'.`,
            });
          }
        }

        // Apply transition changes to model
        ticket.status = newStatus;

        // Automatically manage resolvedAt
        if (newStatus === 'resolved') {
          ticket.resolvedAt = new Date();
        } else if (currentStatus === 'resolved' && newStatus === 'in_progress') {
          // Cleared if moved back from resolved to in_progress
          ticket.resolvedAt = null;
        }
      }
    }

    // Update other fields if provided
    if (subject !== undefined) ticket.subject = subject;
    if (description !== undefined) ticket.description = description;
    if (priority !== undefined) ticket.priority = priority;
    if (customerEmail !== undefined) ticket.customerEmail = customerEmail;

    await ticket.save();

    res.status(200).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error occurred while updating ticket',
      error: error.message,
    });
  }
};

// @desc    Delete a ticket
// @route   DELETE /tickets/:id
// @access  Public
exports.deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const ticket = await Ticket.findByIdAndDelete(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Ticket deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error occurred while deleting ticket',
      error: error.message,
    });
  }
};

// @desc    Get aggregate statistics of tickets
// @route   GET /tickets/stats
// @access  Public
exports.getStats = async (req, res) => {
  try {
    const tickets = await Ticket.find({});

    // Initialize counts
    const statusCounts = { open: 0, in_progress: 0, resolved: 0, closed: 0 };
    const priorityCounts = { low: 0, medium: 0, high: 0, urgent: 0 };
    let slaBreachedOpenCount = 0;

    tickets.forEach(ticket => {
      // Increment status count
      if (statusCounts[ticket.status] !== undefined) {
        statusCounts[ticket.status]++;
      }
      
      // Increment priority count
      if (priorityCounts[ticket.priority] !== undefined) {
        priorityCounts[ticket.priority]++;
      }

      // SLA Breached and currently open
      // 'Open' means currently active (i.e. 'open' or 'in_progress')
      const isOpen = ticket.status === 'open' || ticket.status === 'in_progress';
      if (isOpen && ticket.slaBreached) {
        slaBreachedOpenCount++;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        statusCounts,
        priorityCounts,
        slaBreachedOpenCount,
        totalTickets: tickets.length,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error occurred while generating statistics',
      error: error.message,
    });
  }
};
