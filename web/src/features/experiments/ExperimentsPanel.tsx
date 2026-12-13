import { useEffect, useState } from 'react'
import { worldRef } from '../../engine/worldRef'
import { EXPERIMENTS, EXPERIMENT_WINDOW, experimentById, startExperiment } from '../../engine/experiments'
import {
  answerLesson, endLesson, LESSONS, lessonById, lessonComplete, lessonStep, lessonSummary, startLesson,
} from '../../engine/lessons'
import './ExperimentsPanel.css'

/**
 * ExperimentsPanel - predict, observe, compare - free-form or as a lesson.
 *
 * Each experiment applies one treatment and measures a number over a fixed
 * window of world time. The guided lesson chains three of them with the
 * player's own predictions and ends in a copyable summary. Reads worldRef at
 * 1 Hz like the other panels.
 */
export function ExperimentsPanel() {
  const [, setTick] = useState(0)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 1000)
    return () => clearInterval(interval)
  }, [])

  const world = worldRef.current
  const running = world.scratchpad.experiment
  const last = world.scratchpad.lastExperiment
  const lesson = world.scratchpad.lesson
  const lessonDef = lesson ? lessonById(lesson.id) : undefined
  const step = lessonStep(world)
  const lastResult = lesson && lesson.results.length > 0 ? lesson.results[lesson.results.length - 1] : undefined
  const remaining = running
    ? Math.max(0, EXPERIMENT_WINDOW - Math.floor(world.totalTime - running.startedAt))
    : 0

  const refresh = () => setTick((tick) => tick + 1)

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(lessonSummary(world))
      setCopied(true)
    } catch {
      // Clipboard access can be denied; the summary stays on screen to copy by hand.
    }
  }

  return (
    <div className="experiments-panel">
      {lessonDef && lesson ? (
        lessonComplete(world) ? (
          <div className="lesson-summary" role="status">
            <span className="lesson-summary-title">Lesson complete</span>
            <pre className="lesson-summary-text">{lessonSummary(world)}</pre>
            <div className="lesson-actions">
              <button className="experiment-start" onClick={copySummary}>
                {copied ? 'Copied' : 'Copy summary'}
              </button>
              <button
                className="experiment-start"
                onClick={() => {
                  endLesson(world)
                  setCopied(false)
                  refresh()
                }}
              >
                Close lesson
              </button>
            </div>
          </div>
        ) : (
          <div className="lesson-step" role="status">
            <span className="lesson-step-title">
              Lesson: {lessonDef.title} - step {lesson.step + 1}/{lessonDef.steps.length}
            </span>
            <span className="lesson-question">{step?.question}</span>
            {running ? (
              <span className="lesson-wait">Observing... {remaining}s left</span>
            ) : (
              <div className="lesson-actions">
                <button
                  className="experiment-start"
                  onClick={() => {
                    answerLesson(world, 'UP')
                    refresh()
                  }}
                >
                  It will rise
                </button>
                <button
                  className="experiment-start"
                  onClick={() => {
                    answerLesson(world, 'DOWN')
                    refresh()
                  }}
                >
                  It will fall
                </button>
              </div>
            )}
            {lastResult && (
              <span className={`lesson-verdict ${lastResult.correct ? 'correct' : 'wrong'}`}>
                {lastResult.correct ? 'Correct' : 'Wrong'} - observed {lastResult.observed === 'UP' ? 'rise' : 'fall'}
                {' '}({lastResult.baseline} to {lastResult.result})
              </span>
            )}
          </div>
        )
      ) : (
        <button
          className="experiment-start lesson-start"
          disabled={!!running}
          onClick={() => {
            startLesson(world, LESSONS[0].id)
            refresh()
          }}
        >
          Start guided lesson: {LESSONS[0].title}
        </button>
      )}

      {running && !lesson && (
        <div className="experiment-live" role="status">
          Running: {experimentById(running.id)?.title} - {remaining}s left
        </div>
      )}

      {last && !lesson && (
        <div className={`experiment-result ${last.correct ? 'correct' : 'wrong'}`} role="status">
          <span className="experiment-verdict">
            {last.correct ? 'Prediction confirmed' : 'Prediction wrong'}
          </span>
          <span className="experiment-numbers">
            {last.title}: {last.baseline} to {last.result} - you predicted a {last.predicted === 'UP' ? 'rise' : 'fall'}
          </span>
        </div>
      )}

      <ul className="experiment-list">
        {EXPERIMENTS.map((experiment) => (
          <li key={experiment.id} className="experiment-card">
            <span className="experiment-title">{experiment.title}</span>
            <span className="experiment-hypothesis">{experiment.hypothesis}</span>
            <span className="experiment-treatment">{experiment.treatment}</span>
            <button
              className="experiment-start"
              disabled={!!running || !!lesson}
              onClick={() => {
                startExperiment(world, experiment.id)
                refresh()
              }}
            >
              {running?.id === experiment.id ? 'Running' : 'Run experiment'}
            </button>
          </li>
        ))}
      </ul>

      <p className="experiment-hint">
        One change at a time, judged after a minute of world time. A wrong prediction teaches more than a lucky one.
      </p>
    </div>
  )
}
