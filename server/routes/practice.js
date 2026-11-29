const express = require('express');
const jwt = require('jsonwebtoken');
const Practice = require('../model/Practice');
const {
  generateQuestions,
  questionPrompt,
  currentQuestion,
  questionDeadline,
  finishQuestion,
  forfeitPractice,
  expireQuestion,
  startQuestion,
  practiceResponse,
} = require('../utils/practice');
const { updateRanks } = require('../utils/rank');
const { MIXED_TOPIC, RANKED_TOPICS, findTopic, isTopicId, isUnlocked, topicRankFor } = require('../utils/topics');

const router = express.Router();

const sanitizeUsername = (username) => {
  if (typeof username !== 'string' || !username.trim()) {
    const err = new Error('Unauthorized');
    err.status = 401;
    throw err;
  }
  return String(username).trim();
};

const latestPractice = (username, topic) => {
  const safeUsername = sanitizeUsername(username);
  return Practice.findOne({ username: { $eq: safeUsername }, topic: { $eq: topic } }).sort({ attemptNumber: -1 });
};

const completedFilter = (username) => {
  const safeUsername = sanitizeUsername(username);
  return { username: { $eq: safeUsername }, completedAt: { $ne: null } };
};

const savePractice = async (practice) => {
  await practice.save();
  if (practice.completedAt) {
    await updateRanks(practice.username);
  }
};

const createNewAttempt = async (username, topic, attemptNumber, now) => {
  const safeUsername = sanitizeUsername(username);
  const standing = await updateRanks(safeUsername);
  if (!isUnlocked(findTopic(topic), standing.rank)) {
    throw Object.assign(new Error('Rank up to unlock this topic.'), { status: 403 });
  }

  const attempt = new Practice({
    username: safeUsername,
    topic,
    rank: topicRankFor(topic, standing),
    attemptNumber,
    timeStarted: new Date(now),
    questions: generateQuestions(topic, standing),
  });
  startQuestion(attempt, now);
  await attempt.save();
  return attempt;
};

const topicSummaries = (standing) =>
  [MIXED_TOPIC, ...RANKED_TOPICS].map((topic) => ({
    id: topic.id,
    label: topic.label,
    symbol: topic.symbol,
    minRank: topic.minRank,
    rank: topicRankFor(topic.id, standing),
    unlocked: isUnlocked(topic, standing.rank),
  }));

const sendPractice = (req, res, practice) => {
  const now = Date.now();
  return res.json({
    ...practiceResponse(practice, now),
    serverProcessingMs: now - req.practiceRequestStarted,
  });
};

const withPracticeUser = (handler) => async (req, res, next) => {
  try {
    const safeUsername = sanitizeUsername(req.practiceUsername);
    return await handler(req, res, safeUsername, req.practiceTopic);
  } catch (err) {
    return next(err);
  }
};

const authenticatePractice = (req, res, next) => {
  req.practiceRequestStarted = Date.now();

  const rawAuth = req.get('Authorization');
  if (typeof rawAuth !== 'string' || !rawAuth.startsWith('Bearer ')) {
    return res.sendStatus(401);
  }

  const accessToken = rawAuth.slice(7).trim();
  const secretKey = process.env.ACCESS_TOKEN_SECRET;
  if (!accessToken || !secretKey) {
    return res.sendStatus(401);
  }

  try {
    const verified = jwt.verify(accessToken, secretKey, { algorithms: ['HS256'] });
    const identity = verified?.UserInfo?.username;
    if (typeof identity !== 'string' || !identity.trim()) {
      return res.sendStatus(401);
    }
    req.practiceUsername = String(identity).trim();
    return next();
  } catch {
    return res.sendStatus(401);
  }
};

router.use(authenticatePractice);

router.param('topic', (req, res, next, topic) => {
  if (!isTopicId(topic)) {
    return res.status(404).json({ message: 'Unknown topic.' });
  }
  req.practiceTopic = topic;
  return next();
});

router.get('/topics', withPracticeUser(async (req, res, safeUsername) => {
  const standing = await updateRanks(safeUsername);
  return res.json({ rank: standing.rank, topics: topicSummaries(standing) });
}));

router.get('/stats', withPracticeUser(async (req, res, safeUsername) => {
  const [stats] = await Practice.aggregate([
    { $match: completedFilter(safeUsername) },
    {
      $group: {
        _id: null,
        attempts: { $sum: 1 },
        averageAccuracy: { $avg: '$accuracy' },
        bestAccuracy: { $max: '$accuracy' },
        seconds: { $sum: { $sum: '$questions.elapsedSeconds' } },
        timed: {
          $sum: {
            $size: {
              $filter: { input: '$questions', cond: { $isNumber: '$$this.elapsedSeconds' } },
            },
          },
        },
        questions: { $sum: { $size: '$questions' } },
        timeouts: {
          $sum: {
            $size: { $filter: { input: '$questions', cond: '$$this.timedOut' } },
          },
        },
      },
    },
  ]);

  return res.json({
    attempts: stats?.attempts ?? 0,
    averageAccuracy: stats?.averageAccuracy ?? null,
    bestAccuracy: stats?.bestAccuracy ?? null,
    averageSecondsPerQuestion: stats?.timed ? stats.seconds / stats.timed : null,
    timeoutRate: stats?.questions ? stats.timeouts / stats.questions : null,
  });
}));

router.get('/:topic', withPracticeUser(async (req, res, safeUsername, topic) => {
  const practice = await latestPractice(safeUsername, topic);

  if (practice && expireQuestion(practice, Date.now())) {
    await savePractice(practice);
  } else if (practice?.completedAt) {
    await updateRanks(practice.username);
  }

  return sendPractice(req, res, practice);
}));

router.post('/:topic/start', withPracticeUser(async (req, res, safeUsername, topic) => {
  let practice = await latestPractice(safeUsername, topic);
  const now = Date.now();

  if (!practice) {
    practice = await createNewAttempt(safeUsername, topic, 1, now);
  } else {
    const expired = expireQuestion(practice, now);
    const started = startQuestion(practice, now);
    if (expired || started) {
      await savePractice(practice);
    } else if (practice.completedAt) {
      await updateRanks(practice.username);
    }
  }

  return sendPractice(req, res, practice);
}));

router.post('/:topic/retry', withPracticeUser(async (req, res, safeUsername, topic) => {
  const rawAttemptNumber = req.body?.attemptNumber;
  if (!Number.isInteger(rawAttemptNumber) || rawAttemptNumber < 1) {
    return res.status(400).json({ message: 'An attempt number is required.' });
  }
  const safeAttemptNumber = Number(rawAttemptNumber);

  const latest = await latestPractice(safeUsername, topic);
  if (!latest) {
    return res.status(404).json({ message: 'Start a practice first.' });
  }
  if (latest.attemptNumber !== safeAttemptNumber) {
    return res.status(409).json({ message: 'This practice has already been retried.' });
  }

  const now = Date.now();
  if (!latest.completedAt) {
    forfeitPractice(latest, now);
    await latest.save();
  }

  const practice = await createNewAttempt(safeUsername, topic, latest.attemptNumber + 1, now);
  return sendPractice(req, res, practice);
}));

router.post('/:topic/answer', withPracticeUser(async (req, res, safeUsername, topic) => {
  const rawAttemptNumber = req.body?.attemptNumber;
  const rawQuestionId = req.body?.questionId;
  const rawSelectedAnswer = req.body?.selectedAnswer;

  if (
    !Number.isInteger(rawAttemptNumber) ||
    rawAttemptNumber < 1 ||
    typeof rawQuestionId !== 'string' ||
    !rawQuestionId.trim() ||
    !(rawSelectedAnswer === null || Number.isFinite(rawSelectedAnswer))
  ) {
    return res.status(400).json({ message: 'An attempt, question, and answer choice are required.' });
  }

  const safeAttemptNumber = Number(rawAttemptNumber);
  const safeQuestionId = String(rawQuestionId).trim();
  const safeSelectedAnswer = rawSelectedAnswer === null ? null : Number(rawSelectedAnswer);

  const practice = await latestPractice(safeUsername, topic);
  if (!practice) {
    return res.status(404).json({ message: 'Start a practice first.' });
  }

  const question = currentQuestion(practice);
  if (
    practice.attemptNumber !== safeAttemptNumber ||
    question?._id.toString() !== safeQuestionId ||
    !question?.timeStarted
  ) {
    return res.status(409).json({ message: 'This question is no longer active. Reload the practice.' });
  }

  if (safeSelectedAnswer !== null && !question.choices.includes(safeSelectedAnswer)) {
    return res.status(400).json({ message: 'Select one of the four answer choices.' });
  }

  const now = Date.now();
  if (safeSelectedAnswer === null && now < questionDeadline(question)) {
    return res.status(409).json({
      message: 'The question still has time remaining.',
      retryAfterMs: questionDeadline(question) - now,
    });
  }

  finishQuestion(practice, question, safeSelectedAnswer, now);
  startQuestion(practice, now);
  await savePractice(practice);

  return sendPractice(req, res, practice);
}));

router.get('/:topic/history', withPracticeUser(async (req, res, safeUsername, topic) => {
  const attempts = await Practice.find({ ...completedFilter(safeUsername), topic: { $eq: topic } })
    .sort({ attemptNumber: -1 })
    .limit(50)
    .lean()
    .exec();

  return res.json(
    attempts.map((a) => ({
      attemptNumber: a.attemptNumber,
      rank: a.rank,
      accuracy: a.accuracy,
      completedAt: a.completedAt,
      results: a.questions.map((question) => {
        const { selectedAnswer, correctAnswer, isCorrect, timedOut, elapsedSeconds } = question;
        return {
          prompt: questionPrompt(question),
          selectedAnswer,
          correctAnswer,
          isCorrect,
          timedOut,
          elapsedSeconds,
        };
      }),
    }))
  );
}));

router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.status === 401) {
    return res.sendStatus(401);
  }
  if (err.status === 403) {
    return res.status(403).json({ message: err.message });
  }
  if (err.name === 'VersionError' || err.code === 11000 || err.cause?.code === 11000) {
    return res.status(409).json({ message: 'The practice changed in another request. Reload it to continue.' });
  }
  console.error('Practice Router Error:', err);
  return res.status(500).json({ message: 'Unable to save or load practice. Please try again.' });
});

module.exports = router;