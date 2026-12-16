/**
 * Fondo interactivo con tsParticles (red reactiva al puntero y clics sobre window, 100% offline).
 */
import { useMemo } from 'react'
import Particles, { ParticlesProvider } from '@tsparticles/react'
import { loadSlim } from '@tsparticles/slim'

async function iniciarMotorParticulas(engine) {
  await loadSlim(engine)
}

export default function EmptyParticles() {
  const opciones = useMemo(
    () => ({
      fullScreen: { enable: false },
      background: { color: { value: 'transparent' } },
      fpsLimit: 60,
      detectRetina: true,
      interactivity: {
        detectsOn: 'window',
        events: {
          onHover: { enable: true, mode: 'grab' },
          onClick: { enable: true, mode: 'push' },
        },
        modes: {
          grab: {
            distance: 165,
            links: {
              opacity: 0.55,
              color: '#00F0FF',
            },
          },
          push: {
            quantity: 3,
          },
        },
      },
      particles: {
        number: {
          value: 44,
          density: { enable: true },
        },
        color: { value: ['#00F0FF', '#38BDF8', '#475569'] },
        links: {
          enable: true,
          distance: 145,
          color: '#38BDF8',
          opacity: 0.18,
          width: 1,
        },
        move: {
          enable: true,
          speed: 0.7,
          direction: 'none',
          random: true,
          straight: false,
          outModes: { default: 'bounce' },
        },
        opacity: {
          value: { min: 0.18, max: 0.55 },
          animation: {
            enable: true,
            speed: 0.8,
            sync: false,
          },
        },
        size: { value: { min: 1, max: 2.6 } },
      },
    }),
    []
  )

  return (
    <div className="particulas-fondo" aria-hidden="true">
      <ParticlesProvider init={iniciarMotorParticulas}>
        <Particles
          id="wired-bento-particles"
          options={opciones}
          style={{ width: '100%', height: '100%' }}
        />
      </ParticlesProvider>
    </div>
  )
}
