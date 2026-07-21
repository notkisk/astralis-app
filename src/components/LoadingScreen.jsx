import { useEffect, useState } from 'react'
import { preloadCriticalAssets, preloadLikelyScenes } from '../services/assetPreloader'

export function LoadingScreen({ onDone, sceneReady = false }) {
  const [progress, setProgress] = useState(0)
  const [assetsReady, setAssetsReady] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [phase, setPhase] = useState('Initializing navigation core')

  useEffect(() => {
    const start = performance.now()
    let cancelled = false
    let minimumTimer
    setPhase('Preparing the first visible system')
    preloadCriticalAssets(({ loaded, total }) => {
      if (cancelled) return
      setProgress(Math.min(0.92, loaded / Math.max(total, 1) * 0.92))
      setPhase(loaded >= total ? 'Calibrating navigation' : 'Loading visible textures')
    }).finally(() => {
      if (cancelled) return
      const remaining = Math.max(0, 360 - (performance.now() - start))
      minimumTimer = window.setTimeout(() => {
        setProgress(0.96)
        setPhase('Rendering the first Solar System frame')
        setAssetsReady(true)
      }, remaining)
    })
    return () => {
      cancelled = true
      window.clearTimeout(minimumTimer)
    }
  }, [])

  useEffect(() => {
    if (!assetsReady || !sceneReady) return undefined
    let exitTimer
    let doneTimer
    setProgress(1)
    setPhase('Navigation systems ready')
    exitTimer = window.setTimeout(() => {
      setExiting(true)
      doneTimer = window.setTimeout(() => {
        onDone()
        preloadLikelyScenes()
      }, 560)
    }, 80)
    return () => {
      window.clearTimeout(exitTimer)
      window.clearTimeout(doneTimer)
    }
  }, [assetsReady, onDone, sceneReady])

  return (
    <div
      className="loading-screen"
      style={{ opacity: exiting ? 0 : 1 }}
      aria-label="Loading Astralis"
      role="status"
    >
      {/* Scanline overlay */}
      <div className="loading-scanlines" />

      {/* Ambient radial glow */}
      <div className="loading-glow" />

      {/* Orbiting ring decoration */}
      <div className="loading-orbit-ring loading-orbit-ring--outer" />
      <div className="loading-orbit-ring loading-orbit-ring--inner" />

      {/* Center content */}
      <div className="loading-center">

        {/* Logo / name */}
        <div className="loading-logo">
          {/* SVG star mark */}
          <svg
            className="loading-logo-icon"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Outer glow circle */}
            <circle cx="24" cy="24" r="22" stroke="rgba(79,216,255,0.18)" strokeWidth="1" />
            {/* Eight-point star */}
            <path
              d="M24 4 L26.4 21.6 L44 24 L26.4 26.4 L24 44 L21.6 26.4 L4 24 L21.6 21.6 Z"
              fill="url(#star-grad)"
              opacity="0.92"
            />
            {/* Small centre dot */}
            <circle cx="24" cy="24" r="2.5" fill="#e7fbff" opacity="0.9" />
            <defs>
              <radialGradient id="star-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#8de8ff" />
                <stop offset="100%" stopColor="#4fd8ff" stopOpacity="0.6" />
              </radialGradient>
            </defs>
          </svg>

          {/* Word-mark */}
          <h1 className="loading-wordmark">ASTRALIS</h1>
          <p className="loading-tagline">SOLAR SYSTEM EXPLORER</p>
        </div>

        {/* Progress bar */}
        <div className="loading-bar-track">
          <div
            className="loading-bar-fill"
            style={{ width: `${progress * 100}%` }}
          />
          <div
            className="loading-bar-glow"
            style={{ left: `${progress * 100}%` }}
          />
        </div>

        {/* Percentage */}
        <p className="loading-percent">
          {Math.round(progress * 100)}%
        </p>
        <p className="mt-3 text-[9px] uppercase tracking-[0.24em] text-cyan-100/45">{phase}</p>
      </div>
    </div>
  )
}
