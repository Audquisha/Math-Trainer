process.env.ACCESS_TOKEN_SECRET = 'settings-test-secret';

jest.mock('../utils/rank', () => ({ updateRanks: jest.fn() }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../model/User');

const app = express();
app.use(express.json());
app.use('/api/profile', require('../routes/profile'));

let users;

function api(method, path = '', body, username = 'student') {
  const token = jwt.sign({ UserInfo: { username } }, process.env.ACCESS_TOKEN_SECRET);
  return request(app)[method](`/api/profile${path}`)
    .set('Authorization', `Bearer ${token}`).send(body);
}

beforeEach(() => {
  users = new Map([
    ['student', { username: 'student', role: 'student' }],
    ['teacher', { username: 'teacher', role: 'teacher', darkMode: true }],
  ]);
  jest.spyOn(User, 'findOne').mockImplementation(async ({ username }) => users.get(username));
  jest.spyOn(User, 'findOneAndUpdate').mockImplementation(async ({ username }, update) => {
    const user = users.get(username);
    if (user) Object.assign(user, update.$set);
    return user;
  });
});

afterEach(() => jest.restoreAllMocks());

test('Dark Mode defaults to off for new and existing accounts', async () => {
  expect(new User().darkMode).toBe(false);
  const response = await api('get');
  expect(response.status).toBe(200);
  expect(response.body.darkMode).toBe(false);
});

test('enables and disables Dark Mode, retaining each choice on subsequent profile requests', async () => {
  for (const darkMode of [true, false]) {
    const saved = await api('patch', '/settings', { darkMode });
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({ darkMode });
    const reloaded = await api('get');
    expect(reloaded.body.darkMode).toBe(darkMode);
  }
});

test('only updates the signed-in account and ignores unrelated profile fields', async () => {
  await api('patch', '/settings', { darkMode: false, username: 'teacher', role: 'teacher' });
  expect((await api('get')).body).toMatchObject({ role: 'student', darkMode: false });
  expect((await api('get', '', undefined, 'teacher')).body.darkMode).toBe(true);
});

test.each([undefined, null, 'true', 1, {}, []])('rejects invalid Dark Mode value %p', async (darkMode) => {
  const response = await api('patch', '/settings', { darkMode });
  expect(response.status).toBe(400);
  expect(User.findOneAndUpdate).not.toHaveBeenCalled();
});

test.each([undefined, 'Bearer invalid'])('requires authentication to save settings (%p)', async (authorization) => {
  const pending = request(app).patch('/api/profile/settings').send({ darkMode: true });
  if (authorization) pending.set('Authorization', authorization);
  expect((await pending).status).toBe(401);
  expect(User.findOneAndUpdate).not.toHaveBeenCalled();
});

test('returns 404 if the account no longer exists', async () => {
  expect((await api('patch', '/settings', { darkMode: true }, 'missing')).status).toBe(404);
});

test('reports a failed save without changing the stored setting', async () => {
  User.findOneAndUpdate.mockRejectedValueOnce(new Error('Database unavailable'));
  const response = await api('patch', '/settings', { darkMode: true });
  expect(response.status).toBe(500);
  expect(response.body.message).toBe('Unable to save settings. Please try again.');
  expect((await api('get')).body.darkMode).toBe(false);
});