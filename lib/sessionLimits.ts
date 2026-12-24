const CLOCK_SLACK_SECONDS = 5

// Камера засчитывает не больше двух повторов в секунду, удержание — секунду за секунду.
// Длительность присылает клиент, поэтому она не может быть больше времени, которое прошло
// на сервере с прошлой тренировки. Честность это не доказывает, но отсекает невозможное.
export function isPlausibleSession(
  mode: 'reps' | 'hold',
  value: number,
  duration: number,
  secondsAvailable: number
): boolean {
  const perSecond = mode === 'hold' ? 1 : 2
  return duration <= secondsAvailable + CLOCK_SLACK_SECONDS && value <= perSecond * (duration + 1) + 1
}
