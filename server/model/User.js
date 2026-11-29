const mongoose = require('mongoose')
const Schema = mongoose.Schema;
const { MAX_RANK, RANKED_TOPICS } = require('../utils/topics');

const rankField = (minRank) => ({ type: Number, default: minRank, min: 0, max: MAX_RANK });

const topicRanksSchema = new Schema(
    Object.fromEntries(RANKED_TOPICS.map(topic => [topic.id, rankField(topic.minRank)])),
    { _id: false }
);

const userSchema = new Schema({
    opid: {
        type: String,
        required: [true, 'User opid is required'],
        unique: [true, 'User opid must be unique']
    },
    role: {
        type: String,
        required: [true, 'User roles is required'],
    },
    firstName: {
        type: String,
        required: [true, 'First name required']
    },
    lastName: {
        type: String,
        required: [true, 'Last name required']
    },
    username: {
        type: String,
        required: [true, 'Username required'],
        unique: [true, 'Username must be unique']
    },
    password: {
        type: String,
        required: [true, 'Username required']
    },
    darkMode: {
        type: Boolean,
        default: false
    },
    rank: rankField(0),
    ranks: {
        type: topicRanksSchema,
        default: () => ({})
    }
})

module.exports = mongoose.model('User', userSchema)