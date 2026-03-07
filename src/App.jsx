import { useEffect, useMemo, useRef, useState } from 'react'
import ThreeRoomScene from './components/ThreeRoomScene'
import './App.css'
import roomModelUrl from './assets/Room.glb?url'

function lerp(a, b, t) {
  return a + (b - a) * t
}

function lerpVec3(from, to, t) {
  return [
    lerp(from[0], to[0], t),
    lerp(from[1], to[1], t),
    lerp(from[2], to[2], t),
  ]
}

const sectionsData = [
  {
    id: 'entrance',
    title: 'Вход в комнату',
    text: 'Общий обзор пространства от двери. Подходит для первого впечатления и короткого описания планировки.',
    camera: {
      position: [25, 25, 25],
      lookAt: [0, 0, 0],
    },
  },
  {
    id: 'left-corner',
    title: 'Левый угол',
    text: 'Фокус на левой части комнаты. Здесь можно разместить особенности мебели, освещения или декора.',
    camera: {
      position: [7, 3, 11],
      lookAt: [2, 2, -1],
    },
  },
  {
    id: 'window-zone',
    title: 'Зона у окна',
    text: 'Акцент на естественном освещении и фактурах поверхностей. Секция подходит для визуального сторителлинга.',
    camera: {
      position: [1, 3,15],
      lookAt: [-4, 4, 1],
    },
  },
  {
    id: 'final-view',
    title: 'Финальный ракурс',
    text: 'Итоговый угол камеры для завершения скролл-путешествия по комнате.',
    camera: {
      position: [-5, 3,2],
      lookAt: [-1, 2.9, -2],
    },
  },
]

function App() {
  const [scrollProgress, setScrollProgress] = useState(0)
  const [activeSectionIndex, setActiveSectionIndex] = useState(0)
  const [centerSectionIndex, setCenterSectionIndex] = useState(0)
  const [isCenterIndicatorVisible, setIsCenterIndicatorVisible] = useState(true)
  const [modelLoadProgress, setModelLoadProgress] = useState(0)
  const [isSceneReady, setIsSceneReady] = useState(false)
  const sectionRefs = useRef([])

  const sections = useMemo(() => sectionsData, [])

  const cameraPreset = useMemo(() => {
    const maxIndex = sections.length - 1
    const clampedProgress = Math.max(0, Math.min(maxIndex, scrollProgress))
    const fromIndex = Math.floor(clampedProgress)
    const toIndex = Math.min(maxIndex, fromIndex + 1)
    const t = clampedProgress - fromIndex

    const fromCamera = sections[fromIndex].camera
    const toCamera = sections[toIndex].camera

    return {
      position: lerpVec3(fromCamera.position, toCamera.position, t),
      lookAt: lerpVec3(fromCamera.lookAt, toCamera.lookAt, t),
    }
  }, [scrollProgress, sections])

  useEffect(() => {
    const centerVisibilityWindow = 0.08

    const onScroll = () => {
      const viewportHeight = window.innerHeight
      const rawProgress = viewportHeight > 0 ? window.scrollY / viewportHeight : 0
      const nextProgress = Math.max(0, Math.min(sections.length - 1, rawProgress))
      const nearestCenterIndex = Math.round(nextProgress)
      const distanceToCenter = Math.abs(nextProgress - nearestCenterIndex)

      setScrollProgress((current) =>
        Math.abs(current - nextProgress) < 0.0001 ? current : nextProgress,
      )

      setCenterSectionIndex((current) =>
        current === nearestCenterIndex ? current : nearestCenterIndex,
      )

      setIsCenterIndicatorVisible(distanceToCenter <= centerVisibilityWindow)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
    }
  }, [sections.length])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        let candidateIndex = -1
        let candidateRatio = 0

        entries.forEach((entry) => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.9) {
            return
          }

          const indexValue = Number(entry.target.dataset.index)
          if (!Number.isNaN(indexValue) && entry.intersectionRatio >= candidateRatio) {
            candidateIndex = indexValue
            candidateRatio = entry.intersectionRatio
          }
        })

        if (candidateIndex >= 0) {
          setActiveSectionIndex((current) =>
            current === candidateIndex ? current : candidateIndex,
          )
        }
      },
      {
        threshold: [0.9],
      },
    )

    sectionRefs.current.forEach((section) => {
      if (section) {
        observer.observe(section)
      }
    })

    return () => {
      observer.disconnect()
    }
  }, [])

  const activeSection = sections[activeSectionIndex]

  return (
    <div className="page">
      <div className="sceneLayer">
        <ThreeRoomScene
          cameraPreset={cameraPreset}
          modelPath={roomModelUrl}
          onLoadProgress={setModelLoadProgress}
          onSceneReady={setIsSceneReady}
        />
      </div>

      {!isSceneReady && (
        <div className="loadingOverlay" aria-live="polite">
          <div className="loadingPanel">
            <p>{`Загрузка модели: ${modelLoadProgress}%`}</p>
            <div className="loadingBarTrack">
              <div
                className="loadingBarFill"
                style={{ width: `${modelLoadProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="sectionsOverlay">
        <div className={`sectionTopIndicator ${isCenterIndicatorVisible ? 'visible' : ''}`}>
          <h1>{`Секция ${centerSectionIndex + 1}`}</h1>
        </div>

        <div className="fixedCardLayer">
          <div className="sectionCard sectionCard-enter" key={activeSection.id}>
            <p className="sectionIndex">Секция {activeSectionIndex + 1}</p>
            <h2>{activeSection.title}</h2>
            <p>{activeSection.text}</p>
          </div>
        </div>

        {sections.map((section, index) => (
          <section
            className="scrollSectionTrigger"
            key={section.id}
            data-index={index}
            ref={(element) => {
              sectionRefs.current[index] = element
            }}
          >
            <div className="scrollSectionSpacer" />
          </section>
        ))}
      </div>
    </div>
  )
}

export default App
