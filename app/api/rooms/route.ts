import { randomInt } from 'node:crypto'
import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase-server'
import { isValidDiscipline } from '@/lib/exerciseConfigs'
import { ensureProfile } from '@/lib/profile'
import { checkRateLimit } from '@/lib/rateLimit'
import { readJson } from '@/lib/readJson'
import { ROOM_CODE_LENGTH } from '@/lib/roomCode'

const MAX_ROOMS_PER_OWNER = 20

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: ROOM_CODE_LENGTH }, () =>
    chars[randomInt(chars.length)]
  ).join('')
}

function isMissingColumnError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2022'
}

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let rooms: Array<{
      roomCode: string
      roomName: string
      participantId: string
      name: string
      isOwner: boolean
      discipline: string
    }> = []

    try {
      const participants = await prisma.participant.findMany({
        where: { userId: user.id, removedAt: null },
        include: { room: true },
        orderBy: { createdAt: 'asc' },
      })

      rooms = participants.map(participant => ({
        roomCode: participant.room.code,
        roomName: participant.room.name,
        participantId: participant.id,
        name: participant.name,
        isOwner: participant.room.ownerId === user.id,
        discipline: participant.room.discipline,
      }))
    } catch (err) {
      if (!isMissingColumnError(err)) throw err
      rooms = []
    }

    return NextResponse.json({ rooms })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, discipline } = await readJson(request)
    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Название комнаты обязательно' }, { status: 400 })
    }
    if (name.trim().length > 64) {
      return NextResponse.json({ error: 'Название комнаты не более 64 символов' }, { status: 400 })
    }
    if (typeof discipline !== 'string' || !isValidDiscipline(discipline)) {
      return NextResponse.json({ error: 'Невалидная дисциплина' }, { status: 400 })
    }
    if (
      !checkRateLimit(`rooms:${user.id}`, 10, 60 * 60 * 1000).allowed ||
      (await prisma.room.count({ where: { ownerId: user.id } })) >= MAX_ROOMS_PER_OWNER
    ) {
      return NextResponse.json({ error: 'Слишком много комнат' }, { status: 429 })
    }

    const profile = await ensureProfile(user)

    let code: string
    let attempts = 0
    do {
      code = generateCode()
      attempts++
      if (attempts > 10) throw new Error('Cannot generate unique code')
    } while (
      await prisma.room.findUnique({
        where: { code },
        select: { id: true },
      })
    )

    const { participants, ...room } = await prisma.room.create({
      data: {
        name: name.trim(),
        code,
        ownerId: user.id,
        discipline,
        participants: { create: { name: profile.name, userId: user.id } },
      },
      include: { participants: { select: { id: true, name: true } } },
    })

    return NextResponse.json({ ...room, participant: participants[0] }, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
