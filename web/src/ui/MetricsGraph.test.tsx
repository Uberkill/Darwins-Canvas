import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { MetricsGraph, type GraphLine } from './MetricsGraph'
import type { EcosystemDataPoint } from '../types'

const lines: GraphLine[] = [
  { key: 'herbivore', className: 'line-herb', label: 'Herbivores' },
  { key: 'carnivore', className: 'line-carn' },
]

const point = (time: number, herbivore: number, carnivore: number) => ({
  time, herbivore, carnivore,
} as EcosystemDataPoint)

const history = [point(0, 10, 5), point(60, 40, 20)]

describe('MetricsGraph', () => {
  it('shows a placeholder while there is no history', () => {
    render(<MetricsGraph history={[]} lines={lines} />)

    expect(screen.getByText('Collecting data...')).toBeInTheDocument()
  })

  it('draws one polyline per line with a point per history entry', () => {
    const { container } = render(<MetricsGraph history={history} lines={lines} />)

    const polylines = container.querySelectorAll('polyline')
    expect(polylines).toHaveLength(2)
    expect(polylines[0].getAttribute('points')?.trim().split(' ')).toHaveLength(2)
    expect(polylines[0]).toHaveClass('line-herb')
  })

  it('scales the y axis to 1.2x the largest value', () => {
    render(<MetricsGraph history={history} lines={lines} />)

    // max 40 -> ceil(48)
    expect(screen.getByText('48')).toBeInTheDocument()
    expect(screen.getByText('24')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
  })

  it('renders markers inside the visible window only', () => {
    const { container } = render(
      <MetricsGraph
        history={history}
        lines={lines}
        markers={[{ t: 30, type: 'KILL' }, { t: 9999, type: 'WEATHER' }]}
      />,
    )

    const markers = container.querySelectorAll('.graph-marker')
    expect(markers).toHaveLength(1)
    expect(markers[0]).toHaveClass('marker-danger')
  })

  it('styles every marker type', () => {
    const { container } = render(
      <MetricsGraph
        history={history}
        lines={lines}
        markers={[
          { t: 10, type: 'KILL' },
          { t: 20, type: 'EXTINCTION' },
          { t: 30, type: 'WEATHER' },
          { t: 40, type: 'MILESTONE' },
          { t: 50, type: 'PLAYER_TOOL' },
          { t: 55, type: 'BORN' },
        ]}
      />,
    )

    const classes = [...container.querySelectorAll('.graph-marker')].map((m) => m.getAttribute('class'))
    expect(classes[0]).toContain('marker-danger')
    expect(classes[1]).toContain('marker-danger')
    expect(classes[2]).toContain('marker-weather')
    expect(classes[3]).toContain('marker-milestone')
    expect(classes[4]).toContain('marker-player')
    expect(classes[5]).toContain('marker-life')
  })

  it('shows a readout under the pointer and hides it on leave', () => {
    const { container } = render(<MetricsGraph history={history} lines={lines} />)
    const graph = container.querySelector('.population-graph-container') as HTMLElement
    graph.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 1000, height: 200,
      right: 1000, bottom: 200, x: 0, y: 0, toJSON: () => ({}),
    }) as DOMRect

    fireEvent.pointerMove(graph, { clientX: 900 })

    expect(screen.getByText('1:00')).toBeInTheDocument()
    expect(screen.getByText('Herbivores')).toBeInTheDocument()
    expect(screen.getByText('40')).toBeInTheDocument()

    fireEvent.pointerLeave(graph)

    expect(screen.queryByText('1:00')).not.toBeInTheDocument()
  })

  it('ignores pointer moves before the graph has a layout', () => {
    const { container } = render(<MetricsGraph history={history} lines={lines} />)
    const graph = container.querySelector('.population-graph-container') as HTMLElement

    fireEvent.pointerMove(graph, { clientX: 100 })

    expect(container.querySelector('.graph-readout')).toBeNull()
  })
})
