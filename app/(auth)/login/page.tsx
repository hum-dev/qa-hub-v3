'use client'
import { signIn, useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'

export default function LoginPage() {
  const { data: session, status } = useSession()
  const router  = useRouter()
  const [email, setEmail]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  useEffect(() => {
    if (status === 'authenticated') router.replace('/dashboard')
  }, [status, router])

  const isDev = process.env.NODE_ENV === 'development'

  async function handleDevLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const result = await signIn('credentials', { email, redirect: false })
    if (result?.error) {
      setError('No user found with that email. Try: admin@qahub.dev, tester@qahub.dev, dev@qahub.dev')
    }
    setLoading(false)
  }

  if (status === 'loading') {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
            <ShieldCheck className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-xl leading-none">QA Hub</p>
            <p className="text-slate-400 text-xs">Internal testing platform</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h1 className="text-lg font-semibold text-slate-900 mb-1">Sign in</h1>
          <p className="text-sm text-muted-foreground mb-6">
            {isDev ? 'Enter a seed email to log in (dev mode)' : 'Sign in with your company account'}
          </p>

          {isDev ? (
            <form onSubmit={handleDevLogin} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@qahub.dev"
                  required
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm
                             focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary text-white rounded-lg py-2.5 text-sm font-medium
                           hover:bg-primary/90 transition-colors flex items-center justify-center gap-2
                           disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in
              </button>
              <p className="text-xs text-muted-foreground text-center">
                Dev accounts: admin · tester · dev @qahub.dev
              </p>
            </form>
          ) : (
            <button
              onClick={() => signIn('azure-ad-b2c', { callbackUrl: '/dashboard' })}
              className="w-full bg-primary text-white rounded-lg py-2.5 text-sm font-medium
                         hover:bg-primary/90 transition-colors"
            >
              Continue with company SSO
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
