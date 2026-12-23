import { createHash, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const sha256 = (value: string) => createHash('sha256').update(value).digest()

function isAdmin(req: NextRequest) {
  const expected = process.env.ADMIN_API_KEY
  const provided = req.headers.get('x-admin-key')
  // Без ключа в окружении эндпоинт закрыт для всех
  if (!expected || !provided) return false
  return timingSafeEqual(sha256(provided), sha256(expected))
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const { code } = await params
  const room = await prisma.room.findUnique({ where: { code: code.toUpperCase() } })
  if (!room) {
    return NextResponse.json({ error: 'Room not found' }, { status: 404 })
  }
  await prisma.room.delete({ where: { code: code.toUpperCase() } })
  return NextResponse.json({ ok: true, deleted: code.toUpperCase() })
}
