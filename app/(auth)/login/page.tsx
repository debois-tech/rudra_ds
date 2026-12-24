'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn, signOut } from '@/lib/auth'
import { createSupabaseBrowser } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { getErrorMessage } from '@/lib/error-message'
import { safeRedirectPath } from '@/lib/utils'

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center py-20">
                <Loader2 className="h-5 w-5 animate-spin text-[#f5b800]" />
            </div>
        }>
            <LoginForm />
        </Suspense>
    )
}

function LoginForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const rawRedirect = searchParams.get('redirect')

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showPassword, setShowPassword] = useState(false)

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        try {
            // signIn returns the session which includes user — no need to call getUser() again
            const { user } = await signIn(email, password)
            if (!user) throw new Error('Login failed — no user returned.')

            // Fetch profile using the user.id we already have (one direct query, no getUser())
            const supabase = createSupabaseBrowser()
            const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('role, is_active')
                .eq('id', user.id)
                .single()

            if (profileError || !profile) throw new Error('Could not load your profile.')
            if (!profile.is_active) {
                await signOut()
                setError('Your account is inactive. Contact your administrator.')
                return
            }

            const requestedRedirect = safeRedirectPath(rawRedirect)
            const defaultRedirect = profile.role === 'super_admin' ? '/admin' : '/dashboard/overview'
            router.replace(requestedRedirect || defaultRedirect)
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Login failed. Check your details.'))
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="animate-fade-in">
            {/* Logo goes back to the landing page */}
            <Link href="/" aria-label="MotoAdmin home" className="relative mx-auto mb-8 block h-16 w-[200px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f5b800]">
                <Image src="/logo_icon.png" alt="MotoAdmin" fill sizes="200px" className="object-contain" priority />
            </Link>

            {/* Road-sign card, like the steps on the landing page */}
            <div className="overflow-hidden rounded-2xl border-4 border-[#181b1f] bg-white shadow-[0_24px_50px_rgba(24,27,31,0.18)]">
                <div className="border-b-4 border-[#181b1f] bg-[#f5b800] px-7 py-4">
                    <h1 className="font-[family-name:var(--font-cond)] text-4xl font-extrabold leading-none">Welcome back</h1>
                </div>

                <form onSubmit={handleLogin} className="space-y-5 p-7">
                    <p className="text-[#525a62]">Sign in to your account</p>

                    {error && (
                        <div className="flex items-start gap-2.5 rounded-[10px] border-2 border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="login-email" className="text-sm font-semibold text-[#181b1f]">
                            Email address
                        </Label>
                        <Input
                            id="login-email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            autoComplete="email"
                            className={inputStyle}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="login-password" className="text-sm font-semibold text-[#181b1f]">
                            Password
                        </Label>
                        <div className="relative">
                            <Input
                                id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                autoComplete="current-password"
                                className={`${inputStyle} pr-11`}
                            />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#525a62] hover:text-[#181b1f]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={loading}
                        className="h-12 w-full cursor-pointer rounded-[10px] border-[3px] border-[#181b1f] bg-[#f5b800] text-base font-bold text-[#181b1f] transition-transform hover:-translate-y-0.5 hover:bg-[#f5b800] active:scale-[0.98] disabled:opacity-60"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Signing in…
                            </>
                        ) : (
                            'Sign in'
                        )}
                    </Button>
                </form>
            </div>

            <p className="mt-5 text-center text-sm text-[#525a62]">
                Account access is managed by your administrator
            </p>
        </div>
    )
}

// Same field look as the landing page forms
const inputStyle = 'h-12 rounded-[10px] border-2 border-[#d5dade] bg-white px-4 text-[#181b1f] placeholder:text-gray-400 focus-visible:border-[#0d5f40] focus-visible:ring-2 focus-visible:ring-[#0d5f40]/20'
