const { pick, shuffle } = require('./random');
const { MIXED, findTopic, generatorsFor, unlockedTopics } = require('./topics');

const QUESTION_COUNT = 3;

function createQuestion({ prompt, answer, step = 1, negative = false }, timeAvailable) {
  const offsets = [-3, -2, -1, 1, 2, 3];
  if (step === 1 && Math.abs(answer) >= 20) offsets.push(-10, 10);
  const incorrect = offsets
    .map(offset => Math.round((answer + offset * step) * 100) / 100)
    .filter(value => negative || value >= 0);

  return {
    prompt,
    correctAnswer: answer,
    choices: shuffle([answer, ...shuffle(incorrect).slice(0, 3)]),
    timeAvailable,
  };
}

function questionSource(topicId, { rank, ranks }) {
  if (topicId !== MIXED) return () => pick(generatorsFor(findTopic(topicId), ranks[topicId]))();
  const topics = unlockedTopics(rank);
  return () => {
    const topic = pick(topics);
    return pick(generatorsFor(topic, ranks[topic.id]))();
  };
}

function generateQuestions(topicId, standing) {
  const { getQuestionDuration } = require('../../client/src/utils/questionTimer.js');
  const timeAvailable = getQuestionDuration(1);
  const nextQuestion = questionSource(topicId, standing);
  const questions = new Map();
  while (questions.size < QUESTION_COUNT) {
    const question = nextQuestion();
    questions.set(question.prompt, question);
  }
  return [...questions.values()].map(question => createQuestion(question, timeAvailable));
}

function questionPrompt(question) {
  return question.prompt ?? `${question.factor1} × ${question.factor2} = ?`;
}

function currentQuestion(practice) {
  return practice.questions.find(question => !question.timeSolved);
}

function questionDeadline(question) {
  return question.timeStarted.getTime() + question.timeAvailable * 1000;
}

function finishQuestion(practice, question, selectedAnswer, now) {
  question.timedOut = now >= questionDeadline(question);
  question.selectedAnswer = question.timedOut ? null : selectedAnswer;
  question.isCorrect = !question.timedOut && selectedAnswer === question.correctAnswer;
  question.timeSolved = new Date(question.timedOut ? questionDeadline(question) : now);
  question.elapsedSeconds = (question.timeSolved - question.timeStarted) / 1000;
  practice.accuracy = Math.round(practice.questions.filter(item => item.isCorrect).length / QUESTION_COUNT * 10000) / 100;
  if (!currentQuestion(practice)) practice.completedAt = question.timeSolved;
}

function forfeitPractice(practice, now) {
  for (let question = currentQuestion(practice); question; question = currentQuestion(practice)) {
    if (question.timeStarted) {
      finishQuestion(practice, question, null, now);
    } else {
      question.isCorrect = false;
      question.timeSolved = new Date(now);
    }
  }
  practice.completedAt ??= new Date(now);
}

function expireQuestion(practice, now) {
  const question = currentQuestion(practice);
  if (!question?.timeStarted || now < questionDeadline(question)) return false;
  finishQuestion(practice, question, null, now);
  return true;
}

function startQuestion(practice, now) {
  const question = currentQuestion(practice);
  if (!question || question.timeStarted) return false;
  question.timeStarted = new Date(now);
  return true;
}

function practiceResponse(practice, now = Date.now()) {
  const question = practice && currentQuestion(practice);
  return {
    attemptNumber: practice?.attemptNumber ?? 0,
    accuracy: practice?.accuracy ?? null,
    completed: Boolean(practice?.completedAt),
    answeredCount: practice?.questions.filter(item => item.timeSolved).length ?? 0,
    questionCount: QUESTION_COUNT,
    serverNow: now,
    question: question ? {
      id: question._id.toString(),
      number: practice.questions.indexOf(question) + 1,
      ...(question.timeStarted ? { prompt: questionPrompt(question), choices: question.choices } : {}),
      timeAvailable: question.timeAvailable,
      expiresAt: question.timeStarted ? questionDeadline(question) : null,
    } : null,
    results: practice?.completedAt ? practice.questions.map(item => ({
      prompt: questionPrompt(item),
      selectedAnswer: item.selectedAnswer,
      correctAnswer: item.correctAnswer,
      isCorrect: item.isCorrect,
      timedOut: item.timedOut,
    })) : [],
  };
}

module.exports = {
  createQuestion, generateQuestions, questionPrompt, currentQuestion, questionDeadline,
  finishQuestion, forfeitPractice, expireQuestion, startQuestion, practiceResponse,
};