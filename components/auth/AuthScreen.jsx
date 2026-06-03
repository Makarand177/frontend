'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react'
import { useAuth } from './AuthContext'
import { buildApiUrl } from '@/lib/auth-url'

async function readJsonSafely(response) {
  try {
    return await response.json()
  } catch (_error) {
    return {}
  }
}

function getResponseError(response, payload, fallbackMessage) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }

    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }
  }

  if (!response.ok) {
    return fallbackMessage
  }

  return ''
}

function GoogleIcon({ className = 'h-5 w-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.48-1.12 2.73-2.39 3.58v2.97h3.86c2.26-2.09 3.58-5.17 3.58-8.79z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.97c-1.07.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.32a7.18 7.18 0 0 1 0-4.64V6.59H1.29a12 12 0 0 0 0 10.82l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.59l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  )
}

const inputBaseClass =
  'h-11 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30'

const labelClass = 'text-sm font-medium text-foreground'

const fieldStagger = (index) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.32, delay: 0.1 + index * 0.05, ease: 'easeOut' },
})

export default function AuthScreen() {
  const { login } = useAuth()
  const [mode, setMode] = useState('login')
  const [companyId, setCompanyId] = useState('1')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [registerForm, setRegisterForm] = useState({
    company_name: '',
    username: '',
    password: '',
    confirmPassword: '',
    company_id: '',
    contact_number: '',
    email: ''
  })
  const [nextCompanyId, setNextCompanyId] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [registrationEnabled, setRegistrationEnabled] = useState(false)
  const [verificationLink, setVerificationLink] = useState('')
  const [verifiedAccount, setVerifiedAccount] = useState(null)
  const verifyingTokenRef = useRef('')

  async function verifyRegistrationToken(token) {
    if (verifyingTokenRef.current === token) {
      return
    }

    verifyingTokenRef.current = token || ''
    setMode('verify')
    setError('')
    setSuccess('')
    setVerifiedAccount(null)

    if (!token) {
      setError('Verification link is missing its token. Please register again.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(buildApiUrl('/api/auth/verify-registration'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      })

      const data = await readJsonSafely(res)
      if (!res.ok || !data.success) {
        throw new Error(getResponseError(
          res,
          data,
          'Verification failed. Please request a new registration link.'
        ))
      }

      const account = data.data || {}
      setVerifiedAccount(account)
      setCompanyId(account.company_id ? String(account.company_id) : '')
      setUsername(account.username || '')
      setSuccess(data.message || 'Email verified. Your company account is ready.')
      window.location.hash = 'login'
    } catch (verifyError) {
      setError(verifyError.message || 'Verification failed. Please register again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedAuthError = window.sessionStorage.getItem('mk_auth_error')
      if (storedAuthError) {
        setError(storedAuthError)
        window.sessionStorage.removeItem('mk_auth_error')
      }

      const hash = window.location.hash || ''
      if (hash.startsWith('#verify-registration')) {
        const queryString = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : ''
        const params = new URLSearchParams(queryString)
        verifyRegistrationToken(params.get('token'))
      }
    }

    const loadMeta = async () => {
      try {
        const bootstrapResponse = await fetch(buildApiUrl('/api/auth/bootstrap-status'))
        const bootstrapJson = await readJsonSafely(bootstrapResponse)
        if (!bootstrapResponse.ok) {
          throw new Error(getResponseError(
            bootstrapResponse,
            bootstrapJson,
            'Unable to load login details. Check whether the backend server is running.'
          ))
        }
        const bootstrapData = bootstrapJson?.success ? bootstrapJson.data || {} : {}

        setRegistrationEnabled(bootstrapData.registration_enabled === true)
        setNextCompanyId(bootstrapData.next_company_id ? String(bootstrapData.next_company_id) : '')

      } catch (loadError) {
        setError(loadError.message || 'Unable to load login details.')
      } finally {
        setLoadingMeta(false)
      }
    }

    loadMeta()
  }, [])

  const handleLogin = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const res = await fetch(buildApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: username,
          password,
          company_id: Number(companyId)
        })
      })

      const data = await readJsonSafely(res)
      if (!res.ok || !data.success) {
        throw new Error(getResponseError(
          res,
          data,
          'Login failed. Check whether the backend API is reachable from the frontend.'
        ))
      }

      login(data.token, data.user)
      window.location.hash = 'dashboard'
    } catch (loginError) {
      setError(loginError.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setVerificationLink('')

    if (registerForm.password !== registerForm.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      const res = await fetch(buildApiUrl('/api/auth/register-company'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerForm)
      })

      const data = await readJsonSafely(res)
      if (!res.ok || !data.success) {
        throw new Error(getResponseError(
          res,
          data,
          'Registration failed. Check whether the backend API is reachable from the frontend.'
        ))
      }

      const responseData = data.data || {}
      setSuccess(data.message || 'Verification link sent. Please verify your email to create the company account. Kindly check spam folder.')
      setVerificationLink(responseData.verification_link || '')
    } catch (registerError) {
      setError(registerError.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSso = () => {
    toast.info('Google SSO is coming soon — please use your username and password.')
  }

  const goToLogin = () => {
    setError('')
    setSuccess('')
    setMode('login')
  }

  if (loadingMeta) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-accent" />
          <p className="text-center text-sm text-muted-foreground">Loading login...</p>
        </div>
      </div>
    )
  }

  const headings = {
    login: {
      title: 'Welcome back',
      subtitle: 'Sign in to your EKOS workspace to continue.',
    },
    register: {
      title: 'Create your company account',
      subtitle: 'Spin up a fresh EKOS tenant for your factory in minutes.',
    },
    verify: {
      title: 'Verify company email',
      subtitle: 'We are confirming your registration link before activating the workspace.',
    },
  }

  const heading = headings[mode] || headings.login

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1400px] flex-col lg:flex-row">
        {/* LEFT: Brand panel */}
        <motion.aside
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="relative hidden w-full flex-col justify-between overflow-hidden bg-[#1A1C1E] px-12 py-12 text-white lg:flex lg:w-1/2"
          style={{ backgroundColor: '#1A1C1E' }}
        >
          {/* Subtle accent glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full opacity-10 blur-3xl"
            style={{ backgroundColor: 'var(--accent)' }}
          />

          <div className="relative flex items-center gap-2 text-sm font-medium text-slate-300">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            Manufacturing OS
          </div>

          <div className="relative flex flex-1 flex-col justify-center gap-10 py-10">
            {/* Hero logo — entrance + perpetual float */}
            <motion.div
              initial={{ opacity: 0, scale: 0.82, y: 28 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.95, ease: [0.23, 1, 0.32, 1], delay: 0.2 }}
              className="flex flex-col items-center text-center"
            >
              <motion.img
                src="/auth-logo.png"
                alt="EKOS ERP"
                animate={{ y: [0, -14, 0] }}
                transition={{
                  duration: 4.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="h-[26rem] w-auto select-none drop-shadow-[0_18px_40px_rgba(0,0,0,0.45)] lg:h-[32rem] xl:h-[38rem]"
                draggable={false}
              />
              <p className="-mt-2 text-base text-slate-300">
                Manufacturing ERP for Indian SMEs
              </p>
            </motion.div>

            <motion.ul
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.55 }}
              className="mx-auto w-fit space-y-4 text-[15px] text-slate-200"
            >
              {[
                'Work orders to invoices in one system',
                'Vendor job-work tracking, customer GRNs, GST-ready',
                'Production scheduling, QC, payroll — all included',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    className="mt-0.5 inline-flex h-5 w-5 flex-none items-center justify-center rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          <div className="relative text-xs text-slate-400">
            &copy; 2026 EKOS
          </div>
        </motion.aside>

        {/* RIGHT: Auth form */}
        <motion.main
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="flex w-full flex-1 items-center justify-center bg-card px-6 py-12 sm:px-10 lg:w-1/2 lg:px-12 lg:py-12"
        >
          <div className="w-full max-w-md">
            {/* Mobile-only brand stripe */}
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span className="text-base font-bold tracking-tight text-foreground">EKOS</span>
              </div>
              <span className="text-xs text-muted-foreground">Manufacturing ERP</span>
            </div>

            {/* Back arrow when not in default login */}
            {mode !== 'login' && (
              <button
                type="button"
                onClick={goToLogin}
                className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </button>
            )}

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.05 }}
              className="mb-8"
            >
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {heading.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{heading.subtitle}</p>
            </motion.div>

            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-none" />
                <p>{error}</p>
              </div>
            )}

            {success && mode !== 'login' && (
              <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none" />
                  <p>{success}</p>
                </div>
                {verifiedAccount && mode === 'verify' && (
                  <div className="mt-3 rounded-md bg-card/70 p-3 text-xs text-emerald-900">
                    <p>
                      <span className="font-semibold">Company ID:</span> {verifiedAccount.company_id}
                    </p>
                    <p>
                      <span className="font-semibold">Username:</span> {verifiedAccount.username}
                    </p>
                  </div>
                )}
                {verificationLink && mode === 'register' && (
                  <div className="mt-3 rounded-md bg-card/70 p-3 text-xs">
                    <p className="font-semibold text-emerald-900">Local testing link</p>
                    <p className="mt-1 text-emerald-800">
                      Because email is in console mode, use this link locally:
                    </p>
                    <a
                      className="mt-2 block break-all font-medium text-emerald-700 hover:underline"
                      href={verificationLink}
                    >
                      {verificationLink}
                    </a>
                  </div>
                )}
              </div>
            )}

            {mode === 'login' && (
              <>
                {/* Google SSO (visual stub) */}
                <motion.button
                  type="button"
                  onClick={handleGoogleSso}
                  whileHover={{ scale: 1.005 }}
                  whileTap={{ scale: 0.99 }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: 0.1 }}
                  className="flex h-11 w-full items-center justify-center gap-3 rounded-md border border-input bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent/5"
                >
                  <GoogleIcon />
                  Continue with Google
                </motion.button>

                {/* Divider */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.32, delay: 0.15 }}
                  className="my-6 flex items-center gap-3 text-xs text-muted-foreground"
                >
                  <span className="h-px flex-1 bg-border" />
                  <span className="uppercase tracking-wide">or sign in with credentials</span>
                  <span className="h-px flex-1 bg-border" />
                </motion.div>

                <form onSubmit={handleLogin} className="space-y-5">
                  <motion.div className="space-y-2" {...fieldStagger(0)}>
                    <label htmlFor="username" className={labelClass}>
                      Username
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="username"
                        placeholder="Enter username"
                        className={inputBaseClass}
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        required
                      />
                    </div>
                  </motion.div>

                  <motion.div className="space-y-2" {...fieldStagger(1)}>
                    <label htmlFor="password" className={labelClass}>
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="password"
                        type="password"
                        placeholder="Enter password"
                        className={inputBaseClass}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                      />
                    </div>
                  </motion.div>

                  <motion.div className="space-y-2" {...fieldStagger(2)}>
                    <label htmlFor="companyId" className={labelClass}>
                      Company ID
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        id="companyId"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="Company ID"
                        className={inputBaseClass}
                        value={companyId}
                        onChange={(event) => {
                          const value = event.target.value
                          if (value === '' || /^\d+$/.test(value)) {
                            setCompanyId(value)
                          }
                        }}
                        required
                      />
                    </div>
                  </motion.div>

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.99 }}
                    {...fieldStagger(3)}
                    disabled={loading}
                    className={`flex h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60 ${loading ? 'animate-pulse' : ''}`}
                  >
                    {loading ? 'Signing in...' : 'Sign in'}
                  </motion.button>
                </form>

                {registrationEnabled && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.32, delay: 0.4 }}
                    className="mt-6 text-center text-sm text-muted-foreground"
                  >
                    New to EKOS?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError('')
                        setSuccess('')
                        setMode('register')
                      }}
                      className="font-semibold text-blue-600 transition-colors hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                    >
                      Register your company
                    </button>
                  </motion.div>
                )}

                <p className="mt-8 text-center text-xs text-muted-foreground">
                  ERP system for manufacturing industries
                </p>
              </>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-5">
                <motion.div className="space-y-2" {...fieldStagger(0)}>
                  <label className={labelClass}>Company ID</label>
                  <div
                    className="rounded-md border border-accent/20 bg-accent/5 px-4 py-3 text-sm text-foreground"
                    style={{ borderColor: 'color-mix(in srgb, var(--accent) 25%, transparent)' }}
                  >
                    The company ID will be assigned only after email verification.
                    {nextCompanyId && (
                      <span className="block pt-1 text-xs text-muted-foreground">
                        Current next available ID: {nextCompanyId}
                      </span>
                    )}
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(1)}>
                  <label htmlFor="company_name" className={labelClass}>
                    Company name
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="company_name"
                      placeholder="e.g. My EkosERP"
                      className={inputBaseClass}
                      value={registerForm.company_name}
                      onChange={(event) =>
                        setRegisterForm((prev) => ({ ...prev, company_name: event.target.value }))
                      }
                      required
                    />
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(2)}>
                  <label htmlFor="contact_number" className={labelClass}>
                    Contact number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="contact_number"
                      placeholder="Contact Number"
                      className={inputBaseClass}
                      value={registerForm.contact_number}
                      onChange={(event) => {
                        const value = event.target.value
                        if (value === '' || /^\d+$/.test(value)) {
                          setRegisterForm((prev) => ({ ...prev, contact_number: value }))
                        }
                      }}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      required
                    />
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(3)}>
                  <label htmlFor="email" className={labelClass}>
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="email"
                      type="email"
                      placeholder="Email Address"
                      className={inputBaseClass}
                      value={registerForm.email}
                      onChange={(event) =>
                        setRegisterForm((prev) => ({ ...prev, email: event.target.value }))
                      }
                      required
                    />
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(4)}>
                  <label htmlFor="register_username" className={labelClass}>
                    Admin username
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="register_username"
                      placeholder="Create username"
                      className={inputBaseClass}
                      value={registerForm.username}
                      onChange={(event) =>
                        setRegisterForm((prev) => ({ ...prev, username: event.target.value }))
                      }
                      required
                    />
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(5)}>
                  <label htmlFor="register_password" className={labelClass}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="register_password"
                      type="password"
                      placeholder="Create password"
                      className={inputBaseClass}
                      value={registerForm.password}
                      onChange={(event) =>
                        setRegisterForm((prev) => ({ ...prev, password: event.target.value }))
                      }
                      required
                    />
                  </div>
                </motion.div>

                <motion.div className="space-y-2" {...fieldStagger(6)}>
                  <label htmlFor="confirmPassword" className={labelClass}>
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="confirmPassword"
                      type="password"
                      placeholder="Confirm password"
                      className={inputBaseClass}
                      value={registerForm.confirmPassword}
                      onChange={(event) =>
                        setRegisterForm((prev) => ({
                          ...prev,
                          confirmPassword: event.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                </motion.div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  {...fieldStagger(7)}
                  disabled={loading}
                  className={`flex h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60 ${loading ? 'animate-pulse' : ''}`}
                >
                  {loading ? 'Sending verification link...' : 'Send verification link'}
                </motion.button>

                <div className="pt-2 text-center text-sm text-muted-foreground">
                  Already have a workspace?{' '}
                  <button
                    type="button"
                    onClick={goToLogin}
                    className="font-semibold hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Sign in
                  </button>
                </div>
              </form>
            )}

            {mode === 'verify' && (
              <div className="space-y-5">
                <div
                  className="flex items-center gap-3 rounded-md border border-border bg-muted/40 px-4 py-4 text-sm"
                  aria-live="polite"
                >
                  {loading ? (
                    <>
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                      <span className="text-muted-foreground">
                        Confirming your registration link...
                      </span>
                    </>
                  ) : verifiedAccount ? (
                    <>
                      <CheckCircle2
                        className="h-5 w-5"
                        style={{ color: 'var(--accent)' }}
                      />
                      <span className="text-foreground">
                        Workspace ready. You can now sign in below.
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-5 w-5 text-red-600" />
                      <span className="text-foreground">
                        Verification could not be completed.
                      </span>
                    </>
                  )}
                </div>

                {!loading && (
                  <button
                    type="button"
                    onClick={goToLogin}
                    className="flex h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                  >
                    Go to sign in
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.main>
      </div>
    </div>
  )
}
