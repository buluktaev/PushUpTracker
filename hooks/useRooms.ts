'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase-client'

export interface SavedRoom {
  roomCode: string
  participantId: string
  name: string      // имя пользователя в этой комнате
  roomName: string  // название комнаты для отображения
  discipline?: string
}

interface UseRoomsOptions {
  hydrateFromServer?: boolean
}

// Списки хранятся отдельно по аккаунтам: браузером могут пользоваться несколько человек
const storageKey = (userId: string) => `pushup_rooms:${userId}`

function load(userId: string): SavedRoom[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isSavedRoom) : []
  } catch {
    return []
  }
}

function isSavedRoom(room: unknown): room is SavedRoom {
  if (typeof room !== 'object' || room === null) return false

  const candidate = room as Record<string, unknown>
  return (
    typeof candidate.roomCode === 'string' &&
    typeof candidate.participantId === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.roomName === 'string'
  )
}

export function useRooms(options: UseRoomsOptions = {}) {
  const { hydrateFromServer = true } = options
  const [rooms, setRooms] = useState<SavedRoom[]>([])
  const [loaded, setLoaded] = useState(false)

  const userIdRef = useRef<string | null>(null)

  const save = useCallback((next: SavedRoom[]) => {
    if (userIdRef.current) localStorage.setItem(storageKey(userIdRef.current), JSON.stringify(next))
  }, [])

  useEffect(() => {
    let cancelled = false

    async function init() {
      // Списки в старом формате не привязаны к аккаунту
      localStorage.removeItem('pushup_rooms')
      localStorage.removeItem('pushup_identity')

      try {
        const { data: { session } } = await createClient().auth.getSession()
        if (cancelled || !session) return
        userIdRef.current = session.user.id
        setRooms(load(session.user.id))
        if (!hydrateFromServer) return

        const res = await fetch('/api/rooms')
        if (!res.ok) return

        const data = await res.json()
        if (cancelled || !Array.isArray(data.rooms)) return

        const serverRooms = data.rooms.filter(isSavedRoom)
        setRooms(serverRooms)
        save(serverRooms)
      } catch {
      } finally {
        if (!cancelled) {
          setLoaded(true)
        }
      }
    }

    void init()

    return () => {
      cancelled = true
    }
  }, [hydrateFromServer, save])

  const addRoom = useCallback((room: SavedRoom) => {
    setRooms(prev => {
      // Replace if same roomCode already exists
      const filtered = prev.filter(r => r.roomCode !== room.roomCode)
      const next = [...filtered, room]
      save(next)
      return next
    })
  }, [save])

  const removeRoom = useCallback((code: string) => {
    setRooms(prev => {
      const next = prev.filter(r => r.roomCode !== code)
      save(next)
      return next
    })
  }, [save])

  const clearRooms = useCallback(() => {
    setRooms([])
    save([])
  }, [save])

  const getRoom = useCallback((code: string): SavedRoom | null => {
    return rooms.find(r => r.roomCode === code) ?? null
  }, [rooms])

  const nextRoom = useCallback((currentCode: string): SavedRoom | null => {
    return rooms.find(r => r.roomCode !== currentCode) ?? null
  }, [rooms])

  return { rooms, loaded, addRoom, removeRoom, clearRooms, getRoom, nextRoom }
}
