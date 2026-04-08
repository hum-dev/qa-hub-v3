import { PrismaAdapter } from '@auth/prisma-adapter'
import { NextAuthOptions } from 'next-auth'
import AzureADB2CProvider from 'next-auth/providers/azure-ad-b2c'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'

// Type augmentation lives in types/next-auth.d.ts — do not duplicate here

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as NextAuthOptions['adapter'],

    useSecureCookies: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
  cookies: {
    sessionToken: {
      name: process.env.NEXTAUTH_URL?.startsWith('https://')
        ? '__Secure-next-auth.session-token'
        : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NEXTAUTH_URL?.startsWith('https://') ?? false,
      },
    },
  },

  providers: [
    // ── Production: Azure AD B2C ─────────────────────────────────────────
    ...(process.env.AZURE_AD_B2C_CLIENT_ID
      ? [
          AzureADB2CProvider({
            tenantId:        process.env.AZURE_AD_B2C_TENANT_NAME!,
            clientId:        process.env.AZURE_AD_B2C_CLIENT_ID!,
            clientSecret:    process.env.AZURE_AD_B2C_CLIENT_SECRET!,
            primaryUserFlow: process.env.AZURE_AD_B2C_PRIMARY_USER_FLOW!,
            authorization:   { params: { scope: 'offline_access openid' } },
          }),
        ]
      : []),

    // ── Development: email-only credential bypass ────────────────────────
    ...(process.env.NODE_ENV === 'development'
      ? [
          CredentialsProvider({
            name: 'Dev Login',
            credentials: {
              email: { label: 'Email', type: 'email' },
            },
            async authorize(credentials) {
              if (!credentials?.email) return null
              const user = await prisma.user.findUnique({
                where:  { email: credentials.email },
                select: { id: true, name: true, email: true, role: true, image: true },
              })
              if (!user) return null
              return { id: user.id, name: user.name, email: user.email, role: user.role, image: user.image }
            },
          }),
        ]
      : []),
  ],

  session: { strategy: 'jwt' },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // First sign-in: fetch role from DB
        const dbUser = await prisma.user.findUnique({
          where:  { email: user.email! },
          select: { id: true, role: true },
        })
        token.id   = dbUser?.id   ?? user.id
        token.role = dbUser?.role ?? 'TESTER'
      }
      return token
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id   = token.id
        session.user.role = token.role
      }
      return session
    },
  },

  pages: {
    signIn: '/login',
    error:  '/login',
  },

  secret: process.env.NEXTAUTH_SECRET,
}
