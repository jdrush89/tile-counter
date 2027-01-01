import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSkateContest, HALF_PIPE, halfPipeAt, halfPipeShare, LIP_ANGLE, SKATE_TRICKS, skaterAt } from './garden-skate.ts'

const placements = [[1, 2, 3, 4], [4, 3, 2, 1], [3, 1, 4, 2], [2, 4, 1, 3]]
const contests = placements.flatMap(places => Array.from({ length: 30 }, (_, seed) => ({
  places, contest: createSkateContest(places, `seed-${seed}`),
})))

test('the half-pipe has decks at both ends, curves smoothly down to a flat bottom, and steepens towards each lip', () => {
  assert.deepEqual(halfPipeAt(0.02), { height: HALF_PIPE.height, angle: 0 })
  assert.deepEqual(halfPipeAt(0.5), { height: 0, angle: 0 })
  const lip = halfPipeShare(1)
  assert.ok(Math.abs(halfPipeAt(lip - 1e-9).height - HALF_PIPE.height) < 1e-6)
  assert.ok(LIP_ANGLE > 1.1 && LIP_ANGLE < 1.3, 'the walls are steep but not vertical')
  assert.ok(halfPipeAt(0.75).angle > 0 && halfPipeAt(0.25).angle < 0)
  assert.ok(halfPipeAt(0.8).height > halfPipeAt(0.7).height)
  assert.equal(halfPipeAt(0.3).height, halfPipeAt(0.7).height)
})

test('every animal takes one turn, and the judges score them in finishing order', () => {
  const [first] = contests
  assert.deepEqual(createSkateContest(first.places, 'seed-0'), first.contest)
  for (const { places, contest } of contests) {
    assert.deepEqual(contest.runs.map(run => run.skater).sort(), [0, 1, 2, 3])
    const ranked = [0, 1, 2, 3].sort((a, b) => places[a] - places[b])
    assert.equal(contest.winner, ranked[0])
    for (let rank = 1; rank < 4; rank++) assert.ok(contest.scores[ranked[rank]] < contest.scores[ranked[rank - 1]])
    contest.runs.forEach((run, index) => {
      assert.equal(run.score, contest.scores[run.skater])
      assert.ok(run.start < run.drop && run.drop < run.airs[0].at && run.airs[1].at < run.end)
      if (index) assert.ok(run.start > contest.runs[index - 1].end)
      if (run.bail !== undefined) assert.ok(places[run.skater] >= 3, 'only the bottom two bail')
    })
    assert.ok(contest.duration > contest.finale && contest.finale > contest.runs[3].end)
  }
})

test('winners fly higher and land harder tricks than last place, on average', () => {
  const by = (place: number) => contests.flatMap(({ places, contest }) =>
    contest.runs.filter(run => places[run.skater] === place).flatMap(run => run.airs))
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  assert.ok(mean(by(1).map(air => air.height)) > mean(by(4).map(air => air.height)) + 0.05)
  assert.ok(mean(by(1).map(air => air.trick)) > mean(by(4).map(air => air.trick)) + 3)
  assert.ok(by(1).some(air => SKATE_TRICKS[air.trick].spin === 3))
})

test('skaters stay on the pipe, leave the lips only in the air, and finish on the far deck or in a heap', () => {
  const deck = HALF_PIPE.deck
  for (const { contest } of contests.slice(0, 40)) {
    for (const run of contest.runs) {
      for (let time = run.start; time <= run.end + 300; time += 25) {
        const frame = skaterAt(run, time)
        assert.ok(frame.share >= 0 && frame.share <= 1)
        if (frame.lift > 0) assert.ok(Math.abs(frame.share - 0.5) >= 0.5 - deck - 1e-9, 'airs start from a lip')
      }
      const midAir = skaterAt(run, run.airs[0].at + run.airs[0].length / 2)
      assert.ok(midAir.lift > 0.09 && midAir.trick === SKATE_TRICKS[run.airs[0].trick].name)
      const last = skaterAt(run, run.end + 200)
      if (run.bail === undefined) {
        assert.ok(last.share > 1 - deck && !last.fallen && last.angle === 0)
      } else {
        assert.ok(Math.abs(last.share - 0.5) < 1e-9 && last.fallen && last.board)
      }
    }
  }
})
