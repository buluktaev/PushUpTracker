import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase-server'
import { ensureProfile, syncAuthUserName } from '@/lib/profile'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profile = await ensureProfile(user)
    await syncAuthUserName(supabase, user, profile.name)

    const room = await prisma.room.findUnique({
      where: { code: code.toUpperCase() },
      select: { id: true, name: true, code: true },
    })
    if (!room) {
      return NextResponse.json({ error: 'Комната не найдена' }, { status: 404 })
    }

    const where = { roomId_userId: { roomId: room.id, userId: user.id } }
    const participant = await prisma.participant
      .upsert({
        where,
        create: { name: profile.name, roomId: room.id, userId: user.id },
        update: {},
      })
      .catch(err => {
        // Параллельный запрос успел раньше: участник уже есть
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          return prisma.participant.findUniqueOrThrow({ where })
        }
        throw err
      })
    if (participant.removedAt) {
      return NextResponse.json({ error: 'Владелец исключил вас из комнаты' }, { status: 403 })
    }

    return NextResponse.json({ ...participant, roomName: room.name })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
