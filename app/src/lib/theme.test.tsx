import { describe, expect, it } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTheme } from './theme'

describe('useTheme', () => {
  it('defaults to dark and applies the dark class', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
  })

  it('toggles to light, persists, and toggles back', () => {
    const { result } = renderHook(() => useTheme())
    act(() => result.current.toggleTheme())
    expect(result.current.theme).toBe('light')
    expect(document.documentElement).not.toHaveClass('dark')
    expect(window.localStorage.getItem('pocketledger.theme')).toBe('light')

    act(() => result.current.toggleTheme())
    expect(result.current.theme).toBe('dark')
    expect(window.localStorage.getItem('pocketledger.theme')).toBe('dark')
  })

  it('restores a persisted light theme on mount', () => {
    window.localStorage.setItem('pocketledger.theme', 'light')
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('light')
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
