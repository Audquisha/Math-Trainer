const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const pick = (values) => values[rand(0, values.length - 1)];
const nonZero = (limit) => pick([-1, 1]) * rand(1, limit);

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = rand(0, index);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

module.exports = { rand, pick, nonZero, shuffle };
