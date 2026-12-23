import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase-server'

const MAX_VALUE = 10_000

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { participantId, value, duration } = await request.json()

    if (typeof participantId !== 'string' || !Number.isInteger(value) || value <= 0 || value > MAX_VALUE) {
      return NextResponse.json(
        { error: 'participantId и value обязательны' },
        { status: 400 }
      )
    }
    if (duration !== undefined && (typeof duration !== 'number' || duration < 0)) {
      return NextResponse.json({ error: 'duration должен быть неотрицательным числом' }, { status: 400 })
    }

    const participant = await prisma.participant.findUnique({
      where: { id: participantId }
    })
    if (!participant) {
      return NextResponse.json({ error: 'Участник не найден' }, { status: 404 })
    }
    if (participant.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const date = new Date().toISOString().split('T')[0]
    const session = await prisma.session.create({
      data: { participantId, value, duration: duration ?? 0, date }
    })

    return NextResponse.json(session, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
