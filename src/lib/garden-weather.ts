import { dailyRandom } from './daily-random.ts'

export const WEATHERS = ['sunny', 'rainy', 'stormy', 'snowy', 'windy'] as const
export type Weather = typeof WEATHERS[number]

export const WEATHER_NAMES: Record<Weather, string> = {
  sunny: 'Sunny', rainy: 'Rainy', stormy: 'Stormy', snowy: 'Snowy', windy: 'Windy',
}

// How likely each kind of weather is in each month, January first, as weights in the order of WEATHERS.
// Snow only falls from November to March, and summer brings the most sun and thunderstorms.
const CLIMATE: readonly (readonly number[])[] = [
  [30, 10, 5, 35, 20],
  [30, 10, 5, 35, 20],
  [30, 25, 10, 10, 25],
  [40, 30, 15, 0, 15],
  [45, 30, 15, 0, 10],
  [55, 15, 20, 0, 10],
  [55, 15, 20, 0, 10],
  [55, 15, 20, 0, 10],
  [45, 20, 10, 0, 25],
  [40, 25, 10, 0, 25],
  [35, 25, 5, 15, 20],
  [30, 10, 5, 35, 20],
]

// The day's weather comes from the date, so every device sees the same sky.
export function weatherForDate(key: string): Weather {
  const weights = CLIMATE[Number(key.slice(5, 7)) - 1]
  let roll = dailyRandom(`weather:${key}`)() * weights.reduce((sum, weight) => sum + weight, 0)
  for (const [index, weight] of weights.entries()) {
    roll -= weight
    if (roll < 0) return WEATHERS[index]
  }
  return 'sunny'
}
