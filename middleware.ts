import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl
    const role = req.nextauth.token?.role

    // Admin-only routes
    if (pathname.startsWith('/admin') && role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  },
)

export const config = {
  // Match both the bare route AND any sub-paths
  matcher: [
    '/dashboard',
    '/dashboard/(.*)',
    '/projects',
    '/projects/(.*)',
    '/modules',
    '/modules/(.*)',
    '/issues',
    '/issues/(.*)',
    '/templates',
    '/templates/(.*)',
    '/admin',
    '/admin/(.*)',
  ],
}
