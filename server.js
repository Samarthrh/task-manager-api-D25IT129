require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Task = require('./models/Task');

const app = express();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/task-manager-db';

// ==========================================
// 1. GLOBAL MIDDLEWARES
// ==========================================

// Enable CORS for cross-origin requests from React frontend
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Parse incoming JSON request bodies
app.use(express.json());

// Request Logging Middleware: logs HTTP method, URL, and timestamp
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
});

// Supplementary Problem 1 (Practical 4):
// Middleware that rejects POST/PUT requests missing 'Content-Type: application/json' header
const checkContentType = (req, res, next) => {
  if (['POST', 'PUT'].includes(req.method)) {
    const contentType = req.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      return res.status(415).json({
        error: 'Unsupported Media Type',
        message: 'Content-Type header must be application/json for POST and PUT requests'
      });
    }
  }
  next();
};

app.use(checkContentType);

// ==========================================
// 2. ROUTE-SPECIFIC MIDDLEWARE
// ==========================================

// Validate MongoDB ObjectId format before reaching controller
const validateObjectId = (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      error: 'Invalid ID format',
      message: `"${id}" is not a valid 24-character hexadecimal MongoDB ObjectId`
    });
  }
  next();
};

// ==========================================
// 3. RESTful CRUD ROUTES (MongoDB & Mongoose)
// ==========================================

// Root health & endpoint status
app.get('/', (req, res) => {
  res.status(200).json({
    message: 'Welcome to Task Manager REST API (Practical 6 - Full Stack Integration)',
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Connecting/Disconnected',
    endpoints: {
      getAllTasks: 'GET /tasks',
      getTaskById: 'GET /tasks/:id',
      createTask: 'POST /tasks',
      updateTask: 'PUT /tasks/:id',
      deleteTask: 'DELETE /tasks/:id'
    }
  });
});

// GET /tasks - Retrieve all tasks from MongoDB
app.get('/tasks', async (req, res, next) => {
  try {
    const tasks = await Task.find().sort({ createdAt: -1 });
    res.status(200).json(tasks);
  } catch (err) {
    next(err);
  }
});

// GET /tasks/:id - Retrieve a single task by ID (Supplementary 3)
app.get('/tasks/:id', validateObjectId, async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        error: 'Task not found',
        message: `No task exists with ID ${req.params.id}`
      });
    }
    res.status(200).json(task);
  } catch (err) {
    next(err);
  }
});

// POST /tasks - Create a new task in MongoDB
app.post('/tasks', async (req, res, next) => {
  try {
    const { title, description, completed, priority } = req.body;

    const task = new Task({
      title,
      description,
      completed,
      priority
    });

    const savedTask = await task.save();
    res.status(201).json(savedTask);
  } catch (err) {
    next(err);
  }
});

// PUT /tasks/:id - Update an existing task in MongoDB
app.put('/tasks/:id', validateObjectId, async (req, res, next) => {
  try {
    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true, // Return modified document rather than original
        runValidators: true // Enforce schema validators on update
      }
    );

    if (!updatedTask) {
      return res.status(404).json({
        error: 'Task not found',
        message: `No task exists with ID ${req.params.id}`
      });
    }

    res.status(200).json(updatedTask);
  } catch (err) {
    next(err);
  }
});

// DELETE /tasks/:id - Delete a task from MongoDB
app.delete('/tasks/:id', validateObjectId, async (req, res, next) => {
  try {
    const deletedTask = await Task.findByIdAndDelete(req.params.id);

    if (!deletedTask) {
      return res.status(404).json({
        error: 'Task not found',
        message: `No task exists with ID ${req.params.id}`
      });
    }

    res.status(200).json({
      message: 'Task deleted successfully',
      task: deletedTask
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// 4. 404 HANDLER FOR UNDEFINED ROUTES
// ==========================================
app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found',
    status: 404,
    path: req.originalUrl,
    method: req.method
  });
});

// ==========================================
// 5. GLOBAL ERROR HANDLING MIDDLEWARE
// ==========================================
app.use((err, req, res, next) => {
  console.error('[Error Handler]', err.message || err);

  // Handle Mongoose Validation Errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      error: 'Validation Error',
      details: errors
    });
  }

  // Handle Mongoose CastError (e.g. malformed ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid ID format',
      message: `Invalid ${err.path}: ${err.value}`
    });
  }

  // General 500 Internal Server Error
  res.status(500).json({
    error: 'Something went wrong',
    message: err.message || 'Internal Server Error'
  });
});

// ==========================================
// 6. DATABASE CONNECTION & SEEDING
// ==========================================
async function seedDefaultTasks() {
  const count = await Task.countDocuments();
  if (count === 0) {
    await Task.insertMany([
      {
        title: 'Complete Practical 6 Full Stack Integration',
        description: 'Connect React frontend to Express API with MongoDB persistence',
        priority: 'high',
        completed: false
      },
      {
        title: 'Review Mongoose Schemas & Middleware Pipeline',
        description: 'Understand pre-save hooks, enum validations, and centralized error handling',
        priority: 'medium',
        completed: true
      },
      {
        title: 'Explore Optimistic UI & Toast Notifications',
        description: 'Test instant creation with automatic rollback and user alerts',
        priority: 'low',
        completed: false
      }
    ]);
    console.log('Seeded initial sample tasks into MongoDB');
  }
}

const connectDB = async () => {
  try {
    // Try connecting to configured MongoDB (e.g. local or Atlas) with 2s timeout
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 2000
    });
    console.log(`Connected to MongoDB: ${MONGO_URI}`);
    await seedDefaultTasks();
  } catch (err) {
    console.warn(`Local MongoDB at ${MONGO_URI} is not running (${err.message}).`);
    console.log(`Starting embedded in-memory MongoDB instance for automatic zero-config operation...`);
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const memUri = mongod.getUri();
      await mongoose.connect(memUri);
      console.log(`Connected to In-Memory MongoDB successfully: ${memUri}`);
      await seedDefaultTasks();
    } catch (memErr) {
      console.error(`Failed to start embedded MongoDB: ${memErr.message}`);
    }
  }
};

// ==========================================
// 7. START SERVER
// ==========================================
if (require.main === module) {
  // Listen immediately so client never gets "Failed to fetch"
  app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`Task Manager API running on port ${PORT}`);
    console.log(`URL: http://localhost:${PORT}`);
    console.log(`=========================================`);
  });

  // Connect database in background
  connectDB();
}

module.exports = { app, connectDB };
