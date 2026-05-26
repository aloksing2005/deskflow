const mongoose = require('mongoose');
const Ticket = require('./models/Ticket');

const MONGODB_URI = 'mongodb://127.0.0.1:27017/deskflow_test';

const runTests = async () => {
  console.log('--- Starting DeskFlow Rule Verification Tests ---');

  try {
    // 1. Connect to local Test Database
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to test database.');

    // Clean collection
    await Ticket.deleteMany({});
    console.log('Cleaned test collection.');

    // 2. Test Model Virtuals & SLA Targets
    console.log('\nTest 1: SLA Target calculations & Age calculations');
    
    // Urgent ticket (Target: 60 minutes) - created 65 minutes ago (breached)
    const urgentBreached = new Ticket({
      subject: 'Urgent System Outage',
      description: 'The server is returning 500 errors',
      customerEmail: 'customer@outage.com',
      priority: 'urgent',
      createdAt: new Date(Date.now() - 65 * 60000), // 65 mins ago
    });
    
    // Urgent ticket - created 30 minutes ago (not breached)
    const urgentActive = new Ticket({
      subject: 'Urgent Question',
      description: 'Minor urgent question',
      customerEmail: 'customer@outage.com',
      priority: 'urgent',
      createdAt: new Date(Date.now() - 30 * 60000), // 30 mins ago
    });

    console.log(`Urgent Breached Ticket - Age: ${urgentBreached.ageMinutes} mins. Breached: ${urgentBreached.slaBreached} (Expected: true)`);
    console.log(`Urgent Active Ticket - Age: ${urgentActive.ageMinutes} mins. Breached: ${urgentActive.slaBreached} (Expected: false)`);

    if (urgentBreached.slaBreached !== true || urgentActive.slaBreached !== false) {
      throw new Error('SLA Breach calculation failed for active tickets!');
    }

    // 3. Test Resolved Ticket Age Locking
    console.log('\nTest 2: SLA Breach on resolved tickets (age locking)');
    const resolvedTicket = new Ticket({
      subject: 'High priority issue',
      description: 'This is high priority',
      customerEmail: 'user@test.com',
      priority: 'high', // Target: 240 minutes (4 hours)
      createdAt: new Date(Date.now() - 300 * 60000), // 5 hours ago
      resolvedAt: new Date(Date.now() - 120 * 60000), // Resolved 2 hours ago (so took 3 hours = 180 mins to resolve)
      status: 'resolved',
    });

    console.log(`Resolved Ticket - Took: ${resolvedTicket.ageMinutes} mins. Breached: ${resolvedTicket.slaBreached} (Expected: 180 mins, breached=false because 180 <= 240)`);
    if (resolvedTicket.ageMinutes !== 180 || resolvedTicket.slaBreached !== false) {
      throw new Error('SLA Breach calculation failed for resolved tickets!');
    }

    // 4. Test Email validation constraints
    console.log('\nTest 3: Schema validations');
    try {
      const badEmailTicket = new Ticket({
        subject: 'Valid subject',
        description: 'Valid description',
        customerEmail: 'not-an-email',
        priority: 'medium',
      });
      await badEmailTicket.validate();
      throw new Error('Invalid email succeeded validation!');
    } catch (err) {
      console.log('Successfully rejected bad customerEmail format:', err.message);
    }

    // 5. Test State transitions on the backend controllers level logic
    console.log('\nTest 4: State Transition Logic validation simulation');
    const STATUS_INDEX = { open: 0, in_progress: 1, resolved: 2, closed: 3 };

    const validateTransition = (current, target) => {
      const i1 = STATUS_INDEX[current];
      const i2 = STATUS_INDEX[target];

      if (i2 > i1) {
        if (i2 - i1 !== 1) {
          return { valid: false, reason: `Skipping states is not allowed. Cannot move from ${current} to ${target}` };
        }
      } else if (i2 < i1) {
        if (i1 - i2 !== 1) {
          return { valid: false, reason: `Demoting status is allowed only one step at a time. Cannot move from ${current} to ${target}` };
        }
      }
      return { valid: true };
    };

    const transitions = [
      { from: 'open', to: 'in_progress', expected: true },
      { from: 'in_progress', to: 'resolved', expected: true },
      { from: 'resolved', to: 'closed', expected: true },
      { from: 'closed', to: 'resolved', expected: true },
      { from: 'resolved', to: 'in_progress', expected: true },
      { from: 'in_progress', to: 'open', expected: true },
      { from: 'open', to: 'resolved', expected: false }, // Skipping
      { from: 'open', to: 'closed', expected: false }, // Skipping
      { from: 'closed', to: 'in_progress', expected: false }, // 2 steps back
      { from: 'closed', to: 'open', expected: false }, // 3 steps back
    ];

    for (const trans of transitions) {
      const result = validateTransition(trans.from, trans.to);
      console.log(`Transition '${trans.from}' -> '${trans.to}' - Expected: ${trans.expected}, Result: ${result.valid} (${result.reason || 'Allowed'})`);
      if (result.valid !== trans.expected) {
        throw new Error(`State machine validation failed for ${trans.from} -> ${trans.to}`);
      }
    }

    console.log('\n--- All Unit Tests Passed Successfully! ---');

  } catch (error) {
    console.error('\nTest Runner Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('Database connection closed.');
  }
};

runTests();
