// controllers/noteController.js
const Note = require("../models/note");
const User = require("../models/user"); // Required for population/aggregation
const mongoose = require("mongoose"); // For ObjectId conversion in aggregation

// check ownership
const checkNoteOwnership = async (noteId, userId) => {
  const note = await Note.findById(noteId);
  if (!note) {
    return { success: false, message: "Note not found", status: 404 };
  }
  if (note.userId.toString() !== userId) {
    return { success: false, message: "You are not the owner", status: 403 };
  }
  return { success: true, note };
};

// @route   POST /api/notes
// @desc    Create a single note
// @access  Private
exports.createNote = async (req, res, next) => {
  const { title, content } = req.body;
  const userId = req.user.id; // Get user ID from authenticated token

  try {
    const newNote = new Note({
      title,
      content,
      userId,
    });

    await newNote.save();
    res.status(201).json({ message: "Note created" });
  } catch (err) {
    console.error(err.message);
    next(err); // Pass error to global error handler (for validation, etc.)
  }
};

// @route   PATCH /api/notes/:noteId
// @desc    Update a single note by its ID (owner only)
// @access  Private
exports.updateNoteById = async (req, res, next) => {
  const { noteId } = req.params;
  const userId = req.user.id;
  const updates = req.body;

  try {
    const ownership = await checkNoteOwnership(noteId, userId);
    if (!ownership.success) {
      return res.status(ownership.status).json({ message: ownership.message });
    }

    // Find and update the note, validate: true ensures schema validators run on update
    const updatedNote = await Note.findByIdAndUpdate(
      noteId,
      { $set: updates }, // Use $set to update only provided fields
      { new: true, runValidators: true } // Return the updated document and run schema validators
    );

    res.json({ message: "updated", note: updatedNote });
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   PUT /api/notes/replace/:noteId
// @desc    Replace an entire note document by the new data (owner only)
// @access  Private
exports.replaceNoteById = async (req, res, next) => {
  const { noteId } = req.params;
  const userId = req.user.id;
  const replacementData = req.body;

  try {
    const ownership = await checkNoteOwnership(noteId, userId);
    if (!ownership.success) {
      return res.status(ownership.status).json({ message: ownership.message });
    }

    // Ensure userId in replacementData matches authenticated user, or set it
    // This is crucial for security and data integrity when using overwrite: true
    if (replacementData.userId && replacementData.userId !== userId) {
      return res
        .status(403)
        .json({ message: "Cannot change ownership of note." });
    }
    replacementData.userId = userId; // Ensure the userId is correctly set to the authenticated user

    // Preserve createdAt date, as overwrite: true would otherwise reset it
    replacementData.createdAt = ownership.note.createdAt;

    // Use findByIdAndUpdate with overwrite option.
    const replacedNote = await Note.findByIdAndUpdate(
      noteId,
      replacementData, // Pass the new data directly, without $set, for overwrite
      { new: true, overwrite: true, runValidators: true } // overwrite: true replaces the document
    );

    res.json(replacedNote); // The prompt shows returning the replaced note directly
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   PATCH /api/notes/all
// @desc    Updates the title of all notes created by a logged-in user
// @access  Private
exports.updateAllNotesTitle = async (req, res, next) => {
  const { newTitle } = req.body; // Assuming 'newTitle' is sent in the body
  const userId = req.user.id;

  if (!newTitle) {
    return res.status(400).json({ message: "New title is required" });
  }

  try {
    // Find notes to check if any exist before updating
    const existingNotesCount = await Note.countDocuments({ userId: userId });

    if (existingNotesCount === 0) {
      return res.status(404).json({ message: "No note found for this user" });
    }

    // Update all notes for the user with the new title
    // The custom validator for title will run for each updated document
    await Note.updateMany(
      { userId: userId },
      { $set: { title: newTitle } },
      { runValidators: true } // Run validators on update
    );

    res.json({ message: "All notes updated" });
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   DELETE /api/notes/:noteId
// @desc    Delete a single note by its ID (owner only)
// @access  Private
exports.deleteNoteById = async (req, res, next) => {
  const { noteId } = req.params;
  const userId = req.user.id;

  try {
    const ownership = await checkNoteOwnership(noteId, userId);
    if (!ownership.success) {
      return res.status(ownership.status).json({ message: ownership.message });
    }

    await Note.findByIdAndDelete(noteId);
    res.json({ message: "deleted", note: ownership.note }); // Return deleted note as per prompt
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   GET /api/notes/paginate-sort
// @desc    Retrieve a paginated list of notes for the logged-in user, sorted by createdAt
// @access  Private
exports.getPaginatedAndSortedNotes = async (req, res, next) => {
  const userId = req.user.id;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  try {
    const notes = await Note.find({ userId })
      .sort({ createdAt: -1 }) // Descending order
      .skip(skip)
      .limit(limit);

    const totalNotes = await Note.countDocuments({ userId });

    res.json({
      page,
      limit,
      totalNotes,
      totalPages: Math.ceil(totalNotes / limit),
      notes,
    });
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   GET /api/notes/:noteId
// @desc    Get a note by its ID (owner only)
// @access  Private
exports.getNoteById = async (req, res, next) => {
  const { noteId } = req.params;
  const userId = req.user.id;

  try {
    const ownership = await checkNoteOwnership(noteId, userId);
    if (!ownership.success) {
      return res.status(ownership.status).json({ message: ownership.message });
    }

    res.json(ownership.note);
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   GET /api/notes/note-by-content?content=...
// @desc    Get a note for logged-in user by its content
// @access  Private
exports.getNoteByContent = async (req, res, next) => {
  const userId = req.user.id;
  const { content } = req.query; // Get content from query parameters

  if (!content) {
    return res
      .status(400)
      .json({ message: "Content query parameter is required" });
  }

  try {
    // Using regex for partial and case-insensitive match as it's more common
    // If exact match is strictly required, remove $regex and $options: 'i'
    const notes = await Note.find({
      userId,
      content: { $regex: content, $options: "i" }, // Case-insensitive partial match
    });

    if (notes.length === 0) {
      return res
        .status(404)
        .json({ message: "No note found with that content" });
    }
    res.json(notes); // Return all matching notes, or just the first one if only one is expected
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   GET /api/notes/note-with-user
// @desc    Retrieves all notes for the logged-in user with user information
// @access  Private
exports.getNotesWithUser = async (req, res, next) => {
  const userId = req.user.id;

  try {
    const notes = await Note.find({ userId: userId }).populate(
      "userId",
      "email"
    ); // Populate userId field, selecting only 'email' from User model

    // Transform notes to match desired output format (flat structure, user email directly)
    const formattedNotes = notes.map((note) => ({
      _id: note._id,
      title: note.title,
      userId: {
        email: note.userId ? note.userId.email : null, // Check if userId is populated
      },
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    }));

    res.json(formattedNotes);
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   GET /api/notes/aggregate
// @desc    Using aggregation, retrieves all notes for the logged-in user with user information (name and email) and allow searching notes by the title.
// @access  Private
exports.aggregateNotesWithUser = async (req, res, next) => {
  const userId = req.user.id;
  const { title } = req.query; // Optional title for searching

  try {
    let pipeline = [
      { $match: { userId: mongoose.Types.ObjectId(userId) } }, // Match notes for the logged-in user
      {
        $lookup: {
          from: "users", // The collection name in MongoDB (usually lowercase plural of model name)
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" }, // Deconstructs the user array field from the input documents to output a document for each element.
      {
        $project: {
          _id: 1,
          title: 1,
          content: 1,
          userId: 1, // Keep userId for clarity, if needed
          createdAt: 1,
          updatedAt: 1,
          user: {
            name: "$user.name",
            email: "$user.email",
          },
        },
      },
    ];

    if (title) {
      // Add a match stage for title if provided, case-insensitive partial match
      pipeline.push({
        $match: {
          title: { $regex: title, $options: "i" },
        },
      });
    }

    const aggregatedNotes = await Note.aggregate(pipeline);

    res.json(aggregatedNotes);
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};

// @route   DELETE /api/notes
// @desc    Delete all notes for the logged-in user
// @access  Private
exports.deleteAllNotes = async (req, res, next) => {
  const userId = req.user.id;

  try {
    const result = await Note.deleteMany({ userId: userId });

    if (result.deletedCount === 0) {
      return res
        .status(404)
        .json({ message: "No notes found to delete for this user." });
    }

    res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err.message);
    next(err);
  }
};
