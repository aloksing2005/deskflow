const express = require('express');
const router = express.Router();
const {
  createTicket,
  getTickets,
  updateTicket,
  deleteTicket,
  getStats,
} = require('../controllers/tickets');

// Stats route must be placed BEFORE /tickets/:id so it is not intercepted as an ID parameter
router.get('/stats', getStats);

router.route('/')
  .post(createTicket)
  .get(getTickets);

router.route('/:id')
  .patch(updateTicket)
  .delete(deleteTicket);

module.exports = router;
