import { NextResponse } from 'next/server'
import { readJson } from '@/lib/readJson'
import { createClient } from '@/lib/supabase-server'
import { ensureProfile, MAX_NAME_LENGTH, syncAuthUserName } from '@/lib/profile'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await readJson(request)
    if (typeof body.name === 'string' && body.name.trim().length > 0) {
      if (body.name.trim().length > MAX_NAME_LENGTH) {
        return NextResponse.json({ error: `Имя не более ${MAX_NAME_LENGTH} символов` }, { status: 400 })
      }
      user.user_metadata = {
        ...user.user_metadata,
        name: body.name.trim(),
        display_name: body.name.trim(),
        full_name: body.name.trim(),
      }
    }

    const profile = await ensureProfile(user)
    await syncAuthUserName(supabase, user, profile.name)

    return NextResponse.json(profile, { status: 201 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const profile = await ensureProfile(user)
    await syncAuthUserName(supabase, user, profile.name)

    return NextResponse.json(profile)
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
