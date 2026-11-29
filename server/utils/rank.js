const Practice = require('../model/Practice');
const User = require('../model/User');
const { MAX_RANK, RANKED_TOPICS } = require('./topics');

const PASS_ACCURACY = 100;
const PASSES_PER_RANK = 3;

const topicRank = (topic, passes) =>
  Math.min(MAX_RANK, topic.minRank + Math.floor(Math.max(0, passes) / PASSES_PER_RANK));

const averageRank = (topics, ranks) =>
  topics.reduce((sum, topic) => sum + ranks[topic.id], 0) / topics.length;

function overallRank(ranks) {
  let rank = 0;
  const unlockedAt = (level) => RANKED_TOPICS.filter(topic => topic.minRank <= level);
  while (rank < MAX_RANK && averageRank(unlockedAt(rank), ranks) >= rank + 1) rank++;
  return rank;
}

function standingFromPasses(passesByTopic) {
  const ranks = Object.fromEntries(
    RANKED_TOPICS.map(topic => [topic.id, topicRank(topic, passesByTopic.get(topic.id) ?? 0)])
  );
  return { rank: overallRank(ranks), ranks };
}

async function updateRanks(username) {
  if (typeof username !== 'string' || !username.trim()) {
    throw new Error('A valid username is required to update ranks.');
  }
  const safeUsername = String(username).trim();

  const passes = await Practice.aggregate([
    { $match: { username: { $eq: safeUsername }, completedAt: { $ne: null }, accuracy: { $gte: PASS_ACCURACY } } },
    { $group: { _id: '$topic', passes: { $sum: 1 } } },
  ]).exec();

  const standing = standingFromPasses(new Map(passes.map(({ _id, passes: count }) => [_id, count])));
  const topicRanks = Object.fromEntries(Object.entries(standing.ranks).map(([id, rank]) => [`ranks.${id}`, rank]));

  await User.updateOne(
    { username: { $eq: safeUsername } },
    { $max: { rank: standing.rank, ...topicRanks } }
  ).exec();

  return standing;
}

module.exports = { PASS_ACCURACY, PASSES_PER_RANK, topicRank, overallRank, standingFromPasses, updateRanks };
