// Токены сессии не должны уходить по незашифрованному http
export const cookieOptions = { secure: process.env.NODE_ENV === 'production' }
