const mongoose = require('mongoose');
const { MAX_RANK, TOPIC_IDS } = require('../utils/topics');

const questionSchema = new mongoose.Schema({
  prompt: { type: String, default: null },
  factor1: { type: Number, default: null },
  factor2: { type: Number, default: null },
  choices: {
    type: [Number],
    required: true,
    validate: choices => choices.length === 4 && new Set(choices).size === 4,
  },
  correctAnswer: { type: Number, required: true },
  selectedAnswer: { type: Number, default: null },
  isCorrect: { type: Boolean, default: null },
  timedOut: { type: Boolean, default: false },
  timeStarted: { type: Date, default: null },
  timeAvailable: { type: Number, required: true }, // Seconds, at difficulty 1.
  timeSolved: { type: Date, default: null }, // Resolution time, including timeouts.
  elapsedSeconds: { type: Number, default: null },
});

const practiceSchema = new mongoose.Schema({
  username: { type: String, required: true},
  topic: { type: String, required: true, enum: TOPIC_IDS },
  rank: { type: Number, required: true, min: 0, max: MAX_RANK },
  attemptNumber: { type: Number, required: true, min: 1 },
  accuracy: { type: Number, default: 0, min: 0, max: 100 },
  timeStarted: { type: Date, required: true },
  completedAt: { type: Date, default: null },
  questions: {
    type: [questionSchema],
    validate: questions => questions.length === 3,
  },
}, { optimisticConcurrency: true });
practiceSchema.index({ username: 1, topic: 1, attemptNumber: 1 }, { unique: true });

module.exports = mongoose.model('Practice', practiceSchema);
