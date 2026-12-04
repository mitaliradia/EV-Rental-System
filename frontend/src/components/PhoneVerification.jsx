import { useState, useEffect } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const PhoneVerification = () => {
  const { setAuthUser } = useAuth()
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [devOtpHint, setDevOtpHint] = useState('')
  const [step, setStep] = useState('phone') // 'phone' or 'otp'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isVerified, setIsVerified] = useState(false)
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    checkVerificationStatus()
  }, [])

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const checkVerificationStatus = async () => {
    try {
      const { data } = await api.get('/otp/status')
      setIsVerified(data.isPhoneVerified)
      if (data.phone) setPhone(data.phone)
    } catch (error) {
      console.error('Failed to check verification status')
    }
  }

  const sendOTP = async (e) => {
    e.preventDefault()
    if (!phone || !/^\d{10,15}$/.test(phone.trim())) {
      setError('Please enter a valid 10-15 digit phone number')
      return
    }

    setLoading(true)
    setError('')
    try {
      const response = await api.post('/otp/send', { phone: phone.trim() })
      setDevOtpHint(response.data?.devOtp || '')
      setStep('otp')
      setCountdown(60) // 60 seconds countdown
    } catch (err) {
      console.error('OTP send error:', err)
      setError(err.response?.data?.message || 'Failed to send OTP')
    } finally {
      setLoading(false)
    }
  }

  const verifyOTP = async (e) => {
    e.preventDefault()
    if (!otp || otp.trim().length !== 6) {
      setError('Please enter a valid 6-digit OTP')
      return
    }

    setLoading(true)
    setError('')
    try {
      const { data } = await api.post('/otp/verify', { otp: otp.trim(), phone: phone.trim() })
      setIsVerified(true)
      setAuthUser(prev => prev ? { ...prev, isPhoneVerified: true, phone: data.phone || phone.trim() } : prev)
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid OTP')
    } finally {
      setLoading(false)
    }
  }

  if (isVerified) {
    return (
      <div className="p-8 rounded-3xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 shadow-sm flex items-center gap-4">
        <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center text-white font-bold shrink-0">✓</div>
        <div>
          <h3 className="text-lg font-bold text-emerald-900 dark:text-emerald-200">Phone Verified</h3>
          <p className="text-sm text-emerald-700 dark:text-emerald-400 mt-0.5">{phone}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="card p-6 shadow-sm">
      <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Verify Phone Number</h3>
      <p className="text-xs text-gray-600 dark:text-gray-400 mb-4">
        Verify your phone number via OTP for booking alerts and emergency contact.
      </p>

      {step === 'phone' ? (
        <form onSubmit={sendOTP}>
          <div className="mb-4">
            <label className="label">Phone Number</label>
            <div className="flex">
              <span className="inline-flex items-center px-3 text-sm text-gray-900 dark:text-gray-300 bg-gray-200 dark:bg-gray-700 border border-r-0 border-gray-300 dark:border-gray-600 rounded-l-xl">
                +91
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter 10-digit number"
                maxLength="15"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-r-xl focus:ring-2 focus:ring-primary-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 text-sm"
                required
              />
            </div>
          </div>
          
          {error && <div className="mb-4 text-xs font-semibold text-red-600 dark:text-red-400">{error}</div>}
          
          <button
            type="submit"
            disabled={loading}
            className="w-full btn btn-primary py-2.5 text-xs font-bold"
          >
            {loading ? 'Sending...' : 'Send OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyOTP}>
          <div className="mb-4">
            <label className="label">Enter OTP</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6-digit OTP"
              maxLength="6"
              className="input text-center text-lg tracking-widest"
              required
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              OTP sent to +91 {phone}
            </p>
            {devOtpHint && (
              <p className="text-xs text-primary-600 dark:text-primary-400 mt-1 font-semibold">
                Dev Mode OTP: {devOtpHint}
              </p>
            )}
          </div>
          
          {error && <div className="mb-4 text-xs font-semibold text-red-600 dark:text-red-400">{error}</div>}
          
          <button
            type="submit"
            disabled={loading}
            className="w-full btn btn-primary py-2.5 text-xs font-bold mb-2"
          >
            {loading ? 'Verifying...' : 'Verify OTP'}
          </button>
          
          <button
            type="button"
            onClick={() => setStep('phone')}
            disabled={countdown > 0}
            className="w-full btn btn-ghost py-2 text-xs font-bold disabled:opacity-50"
          >
            {countdown > 0 ? `Change Number (${countdown}s)` : 'Change Number'}
          </button>
        </form>
      )}
    </div>
  )
}

export default PhoneVerification