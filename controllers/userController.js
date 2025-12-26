// controllers/noteController.js
const Note = require('../models/note');
const User = require('../models/user');
const mongoose = require('mongoose');

const checkNoteOwnership = async (noteId, userId) => {
    const note = await Note.findById(noteId);
    if (!note) { return { success: false, message: 'Note not found', status: 404 }; }
    if (note.userId.toString() !== userId) { return { success: false, message: 'You are not the owner', status: 403 }; }
    return { success: true, note };
};

exports.createNote = async (req, res, next) => {
    const { title, content } = req.body;
    const userId = req.user.id;
    try {
        const newNote = new Note({ title, content, userId });
        await newNote.save();
        res.status(201).json({ message: 'Note created' });
    } catch (err) { next(err); }
};

exports.updateNoteById = async (req, res, next) => {
    const { noteId } = req.params;
    const userId = req.user.id;
    const updates = req.body;
    try {
        const ownership = await checkNoteOwnership(noteId, userId);
        if (!ownership.success) { return res.status(ownership.status).json({ message: ownership.message }); }
        const updatedNote = await Note.findByIdAndUpdate(noteId, { $set: updates }, { new: true, runValidators: true });
        res.json({ message: 'updated', note: updatedNote });
    } catch (err) { next(err); }
};

exports.replaceNoteById = async (req, res, next) => {
    const { noteId } = req.params;
    const userId = req.user.id;
    const replacementData = req.body;
    try {
        const ownership = await checkNoteOwnership(noteId, userId);
        if (!ownership.success) { return res.status(ownership.status).json({ message: ownership.message }); }
        if (replacementData.userId && replacementData.userId !== userId) { return res.status(403).json({ message: 'Cannot change ownership of note.' }); }
        replacementData.userId = userId;
        replacementData.createdAt = ownership.note.createdAt;
        const replacedNote = await Note.findByIdAndUpdate(noteId, replacementData, { new: true, overwrite: true, runValidators: true });
        res.json(replacedNote);
    } catch (err) { next(err); }
};

exports.updateAllNotesTitle = async (req, res, next) => {
    const { newTitle } = req.body;
    const userId = req.user.id;
    if (!newTitle) { return res.status(400).json({ message: 'New title is required' }); }
    try {
        const existingNotesCount = await Note.countDocuments({ userId: userId });
        if (existingNotesCount === 0) { return res.status(404).json({ message: 'No note found for this user' }); }
        await Note.updateMany({ userId: userId }, { $set: { title: newTitle } }, { runValidators: true });
        res.json({ message: 'All notes updated' });
    } catch (err) { next(err); }
};

exports.deleteNoteById = async (req, res, next) => {
    const { noteId } = req.params;
    const userId = req.user.id;
    try {
        const ownership = await checkNoteOwnership(noteId, userId);
        if (!ownership.success) { return res.status(ownership.status).json({ message: ownership.message }); }
        await Note.findByIdAndDelete(noteId);
        res.json({ message: 'deleted', note: ownership.note });
    } catch (err) { next(err); }
};

exports.getPaginatedAndSortedNotes = async (req, res, next) => {
    const userId = req.user.id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    try {
        const notes = await Note.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit);
        const totalNotes = await Note.countDocuments({ userId });
        res.json({ page, limit, totalNotes, totalPages: Math.ceil(totalNotes / limit), notes });
    } catch (err) { next(err); }
};

exports.getNoteById = async (req, res, next) => {
    const { noteId } = req.params;
    const userId = req.user.id;
    try {
        const ownership = await checkNoteOwnership(noteId, userId);
        if (!ownership.success) { return res.status(ownership.status).json({ message: ownership.message }); }
        res.json(ownership.note);
    } catch (err) { next(err); }
};

exports.getNoteByContent = async (req, res, next) => {
    const userId = req.user.id;
    const { content } = req.query;
    if (!content) { return res.status(400).json({ message: 'Content query parameter is required' }); }
    try {
        const notes = await Note.find({ userId, content: { $regex: content, $options: 'i' } });
        if (notes.length === 0) { return res.status(404).json({ message: 'No note found with that content' }); }
        res.json(notes);
    } catch (err) { next(err); }
};

exports.getNotesWithUser = async (req, res, next) => {
    const userId = req.user.id;
    try {
        const notes = await Note.find({ userId: userId }).populate('userId', 'email');
        const formattedNotes = notes.map(note => ({
            _id: note._id,
            title: note.title,
            userId: { email: note.userId ? note.userId.email : null },
            createdAt: note.createdAt,
            updatedAt: note.updatedAt
        }));
        res.json(formattedNotes);
    } catch (err) { next(err); }
};

exports.aggregateNotesWithUser = async (req, res, next) => {
    const userId = req.user.id;
    const { title } = req.query;
    try {
        let pipeline = [
            { $match: { userId: mongoose.Types.ObjectId(userId) } },
            { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
            { $unwind: '$user' },
            { $project: { _id: 1, title: 1, content: 1, userId: 1, createdAt: 1, updatedAt: 1, user: { name: '$user.name', email: '$user.email' } } }
        ];
        if (title) { pipeline.push({ $match: { title: { $regex: title, $options: 'i' } } }); }
        const aggregatedNotes = await Note.aggregate(pipeline);
        res.json(aggregatedNotes);
    } catch (err) { next(err); }
};

exports.deleteAllNotes = async (req, res, next) => {
    const userId = req.user.id;
    try {
        const result = await Note.deleteMany({ userId: userId });
        if (result.deletedCount === 0) { return res.status(404).json({ message: 'No notes found to delete for this user.' }); }
        res.json({ message: 'Deleted' });
    } catch (err) { next(err); }
};