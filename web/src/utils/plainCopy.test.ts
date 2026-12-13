import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { usePlainCopy } from './plainCopy'
import { useSettingsStore } from '../store/useSettingsStore'

describe('usePlainCopy', () => {
  beforeEach(() => useSettingsStore.setState({ simpleWords: false }))

  it('keeps the normal copy by default', () => {
    const { result } = renderHook(() => usePlainCopy())
    expect(result.current('Faith', 'Worship')).toBe('Faith')
  })

  it('swaps in the simple copy when Simple Words is on', () => {
    useSettingsStore.setState({ simpleWords: true })
    const { result } = renderHook(() => usePlainCopy())
    expect(result.current('Faith', 'Worship')).toBe('Worship')
  })
})
