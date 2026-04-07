let initialized = false

export function initInsights() {
  if (initialized) return
  const connStr = process.env.APPLICATIONINSIGHTS_CONNECTION_STRING
  if (!connStr) return

  try {
    // Dynamic require so it doesn't break when not installed
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const appInsights = require('applicationinsights') as typeof import('applicationinsights')
    appInsights
      .setup(connStr)
      .setAutoDependencyCorrelation(true)
      .setAutoCollectRequests(true)
      .setAutoCollectPerformance(true, true)
      .setAutoCollectExceptions(true)
      .setAutoCollectDependencies(true)
      .setAutoCollectConsole(true)
      .setUseDiskRetryCaching(true)
      .setSendLiveMetrics(false)
      .start()

    initialized = true
    console.log('✓ Application Insights connected')
  } catch {
    console.warn('Application Insights not available, skipping')
  }
}
