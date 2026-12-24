import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getExerciseConfig } from '@/lib/exerciseConfigs'
import { checkRateLimit } from '@/lib/rateLimit'
import { readJson } from '@/lib/readJson'
import { isPlausibleSession } from '@/lib/sessionLimits'
import { createClient } from '@/lib/supabase-server'

const MAX_VALUE = 10_000

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { participantId, value, duration } = await readJson(request)

    if (typeof participantId !== 'string' || typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > MAX_VALUE) {
      return NextResponse.json(
        { error: 'participantId и value обязательны' },
        { status: 400 }
      )
    }
    if (typeof duration !== 'number' || duration < 0) {
      return NextResponse.json({ error: 'duration должен быть неотрицательным числом' }, { status: 400 })
    }

    const participant = await prisma.participant.findUnique({
      where: { id: participantId },
      include: { room: { select: { discipline: true } } },
    })
    if (!participant || participant.removedAt) {
      return NextResponse.json({ error: 'Участник не найден' }, { status: 404 })
    }
    if (participant.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (!checkRateLimit(`sessions:${user.id}`, 60, 60 * 60 * 1000).allowed) {
      return NextResponse.json({ error: 'Слишком много тренировок подряд' }, { status: 429 })
    }

    const previous = await prisma.session.findFirst({
      where: { participant: { userId: user.id } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    })
    const since = previous?.createdAt ?? participant.createdAt
    const mode = getExerciseConfig(participant.room.discipline)?.mode ?? 'reps'
    if (!isPlausibleSession(mode, value, duration, (Date.now() - since.getTime()) / 1000)) {
      return NextResponse.json({ error: 'Результат не похож на настоящую тренировку' }, { status: 400 })
    }

    const date = new Date().toISOString().split('T')[0]
    const session = await prisma.session.create({
      data: { participantId, value, duration, date }
    })

    return NextResponse.json(session, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
