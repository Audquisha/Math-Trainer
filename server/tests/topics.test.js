process.env.ACCESS_TOKEN_SECRET = 'topics-test-secret';

jest.mock('uuid', () => ({ v4: () => 'test-opid' }));
jest.mock('../../client/src/utils/questionTimer.js', () => ({
  getQuestionDuration: jest.fn(() => 10),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const Practice = require('../model/Practice');
const User = require('../model/User');
const { MAX_RANK, MIXED, RANKED_TOPICS, TOPIC_IDS, generatorsFor, unlockedTopics } = require('../utils/topics');
const { generateQuestions } = require('../utils/practice');
const { overallRank, standingFromPasses, topicRank, updateRanks } = require('../utils/rank');

const token = (username = 'student') =>
  jwt.sign({ UserInfo: { username } }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: '1h' });

const practiceApi = (method, path) =>
  request(app)[method](`/api/practice${path}`).set('Authorization', `Bearer ${token()}`).send({});

const leaderboardApi = (query) =>
  request(app).get(`/api/leaderboard${query}`).set('Authorization', `Bearer ${token()}`);

const passesFor = (entries) => new Map(Object.entries(entries));
const allRanks = (rank) => Object.fromEntries(RANKED_TOPICS.map(topic => [topic.id, Math.max(rank, topic.minRank)]));

afterEach(() => {
  jest.restoreAllMocks();
});

describe('topic catalog', () => {
  test.each(RANKED_TOPICS.map(topic => [topic.id, topic]))('%s has one level per rank from its unlock rank to 6th grade', (_, topic) => {
    expect(topic.levels).toHaveLength(MAX_RANK - topic.minRank + 1);
    for (let rank = topic.minRank; rank <= MAX_RANK; rank++) {
      for (const generate of generatorsFor(topic, rank)) {
        for (let sample = 0; sample < 200; sample++) {
          const { prompt, answer, negative } = generate();
          expect(prompt).toContain('?');
          expect(Number.isFinite(answer)).toBe(true);
          if (!negative) expect(answer).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  test('merges fractions, decimals and ratios into one topic and keeps operations separate', () => {
    expect(TOPIC_IDS).toEqual([
      MIXED, 'addition', 'subtraction', 'patterns', 'multiplication', 'division', 'fractions', 'expressions', 'statistics',
    ]);
    const fractionPrompts = generatorsFor(RANKED_TOPICS.find(t => t.id === 'fractions'), MAX_RANK).map(generate => generate().prompt);
    expect(fractionPrompts.some(prompt => prompt.includes(':'))).toBe(true);
    expect(fractionPrompts.some(prompt => prompt.includes('/'))).toBe(true);
  });

  test.each(TOPIC_IDS)('%s builds three distinct questions with four unique choices', (topicId) => {
    const standing = { rank: MAX_RANK, ranks: allRanks(MAX_RANK) };
    for (let attempt = 0; attempt < 100; attempt++) {
      const questions = generateQuestions(topicId, standing);
      expect(new Set(questions.map(q => q.prompt)).size).toBe(3);
      for (const question of questions) {
        expect(new Set(question.choices).size).toBe(4);
        expect(question.choices).toContain(question.correctAnswer);
      }
    }
  });

  test('mixed practice only draws from unlocked topics', () => {
    const standing = { rank: 0, ranks: allRanks(0) };
    const prompts = Array.from({ length: 200 }, () => generateQuestions(MIXED, standing)).flat().map(q => q.prompt);
    expect(prompts.some(prompt => /[×÷/:x]/.test(prompt))).toBe(false);
  });
});

describe('ranks', () => {
  test('each topic climbs one rank every three perfect attempts, starting at its unlock rank', () => {
    const division = RANKED_TOPICS.find(t => t.id === 'division');
    expect(topicRank(division, 0)).toBe(3);
    expect(topicRank(division, 5)).toBe(4);
    expect(topicRank(division, 999)).toBe(MAX_RANK);
  });

  test('overall rank is the floored average of unlocked topic ranks', () => {
    expect(standingFromPasses(new Map()).rank).toBe(0);
    expect(standingFromPasses(passesFor({ addition: 6, subtraction: 6, patterns: 3 })).rank).toBe(1);
    expect(overallRank(allRanks(MAX_RANK))).toBe(MAX_RANK);
  });

  test('newly unlocked topics join the average and cannot be skipped by grinding early topics', () => {
    const grinding = standingFromPasses(passesFor({ addition: 18, subtraction: 18, patterns: 18 }));
    expect(grinding.rank).toBe(4);
    expect(unlockedTopics(grinding.rank).map(t => t.id)).toEqual([
      'addition', 'subtraction', 'patterns', 'multiplication', 'division', 'fractions',
    ]);
  });

  test('stores every rank with $max so a delayed update cannot lower them', async () => {
    jest.spyOn(Practice, 'aggregate').mockReturnValue({ exec: async () => [{ _id: 'addition', passes: 3 }, { _id: MIXED, passes: 9 }] });
    const updateOne = jest.spyOn(User, 'updateOne').mockReturnValue({ exec: async () => ({}) });
    const standing = await updateRanks('student');
    expect(standing.ranks.addition).toBe(1);
    expect(updateOne).toHaveBeenCalledWith({ username: { $eq: 'student' } }, { $max: expect.objectContaining({ rank: 0, 'ranks.addition': 1 }) });
  });
});

describe('topic routes', () => {
  beforeEach(() => {
    jest.spyOn(Practice, 'aggregate').mockReturnValue({ exec: async () => [] });
    jest.spyOn(User, 'updateOne').mockReturnValue({ exec: async () => ({}) });
  });

  test('lists every topic with its rank and lock state', async () => {
    const response = await practiceApi('get', '/topics');
    expect(response.status).toBe(200);
    expect(response.body.rank).toBe(0);
    const division = response.body.topics.find(t => t.id === 'division');
    expect(division).toMatchObject({ label: 'Division', minRank: 3, rank: 3, unlocked: false });
    expect(response.body.topics.find(t => t.id === MIXED)).toMatchObject({ rank: 0, unlocked: true });
    expect(response.body.topics[0]).not.toHaveProperty('levels');
  });

  test.each(['/unknown', '/__proto__/start', '/constructor/history', '/ADDITION'])('rejects unknown topic %s before touching practice data', async (path) => {
    const findOne = jest.spyOn(Practice, 'findOne');
    expect((await practiceApi(path.endsWith('start') ? 'post' : 'get', path)).status).toBe(404);
    expect(findOne).not.toHaveBeenCalled();
  });

  test('refuses to start a locked topic', async () => {
    const query = Promise.resolve(null);
    query.sort = () => query;
    jest.spyOn(Practice, 'findOne').mockReturnValue(query);
    const save = jest.spyOn(Practice.prototype, 'save');
    const response = await practiceApi('post', '/division/start');
    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/unlock/);
    expect(save).not.toHaveBeenCalled();
  });

  test('scopes practice lookups to the requested topic', async () => {
    const query = Promise.resolve(null);
    query.sort = () => query;
    const findOne = jest.spyOn(Practice, 'findOne').mockReturnValue(query);
    expect((await practiceApi('get', '/subtraction')).status).toBe(200);
    expect(findOne).toHaveBeenCalledWith({ username: { $eq: 'student' }, topic: { $eq: 'subtraction' } });
  });

  test.each(['', '?topic=', '?topic=nope', '?topic=addition&topic=division', '?topic[$ne]=x'])('leaderboard requires one valid topic (%s)', async (query) => {
    const findUser = jest.spyOn(User, 'findOne');
    expect((await leaderboardApi(query)).status).toBe(400);
    expect(findUser).not.toHaveBeenCalled();
  });

  test('leaderboard filters by topic and reports the rank for that topic', async () => {
    jest.spyOn(User, 'findOne').mockReturnValue({ exec: async () => ({ opid: 'me', role: 'student' }) });
    const aggregate = jest.spyOn(Practice, 'aggregate').mockResolvedValueOnce([
      { _id: 'ava', totalAttempts: 3, totalPasses: 3, avgScore: 100, user: { rank: 2, ranks: { division: 4 } } },
      { _id: 'student', totalAttempts: 1, totalPasses: 0, avgScore: 0, user: { rank: 0 } },
    ]);
    const response = await leaderboardApi('?topic=division');
    expect(aggregate.mock.calls[0][0][0].$match.topic).toEqual({ $eq: 'division' });
    expect(response.body.map(row => row.rank)).toEqual([4, 3]);
    const lookup = aggregate.mock.calls[0][0].find(stage => stage.$lookup).$lookup;
    expect(lookup.pipeline).toEqual([{ $project: { _id: 0, role: 1, rank: 1, ranks: 1 } }]);
  });
});
