import type { Scenario, ScenarioContext, ScenarioStatus } from './scenarioTypes'

/** Fail conditions win ties: a dead ecosystem is never a victory. */
export function evaluateScenario(scenario: Scenario, context: ScenarioContext): ScenarioStatus {
  if (scenario.rules.fail.some((condition) => condition.check(context))) return 'lost'
  if (scenario.rules.win.every((condition) => condition.check(context))) return 'won'
  return 'running'
}
