// routes/noteRoutes.js
const express = require('express');
const router = express.Router();
const noteController = require('../controllers/noteController');
const auth = require('../middleware/auth');

router.post('/', auth, noteController.createNote);
router.patch('/:noteId', auth, noteController.updateNoteById);
router.put('/replace/:noteId', auth, noteController.replaceNoteById);
router.patch('/all', auth, noteController.updateAllNotesTitle);
router.delete('/:noteId', auth, noteController.deleteNoteById);
router.get('/paginate-sort', auth, noteController.getPaginatedAndSortedNotes);
router.get('/:noteId', auth, noteController.getNoteById);
router.get('/note-by-content', auth, noteController.getNoteByContent);
router.get('/note-with-user', auth, noteController.getNotesWithUser);
router.get('/aggregate', auth, noteController.aggregateNotesWithUser);
router.delete('/', auth, noteController.deleteAllNotes);

module.exports = router;