import { useSettingsStore } from '../store/useSettingsStore'

/**
 * Copy that can be said two ways: with Simple Words on, jargon gets a plain
 * phrase for younger players. Subscribing to the store keeps every converted
 * surface in sync when the setting changes.
 */
export function usePlainCopy(): (normal: string, simple: string) => string {
  const simpleWords = useSettingsStore((state) => state.simpleWords)
  return (normal, simple) => (simpleWords ? simple : normal)
}
