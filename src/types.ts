export type Severity = 'critical' | 'high' | 'medium' | 'low'

export type RankingAction = 'migrate' | 'delete'

export type Ranking = {
  site: string
  category: string
  severity: Severity
  reason: string
  action: RankingAction
}

export type ProgressStatus = 'todo' | 'migrated' | 'deleted' | 'not-needed'

export type Progress = {
  status: ProgressStatus
  severityOverride?: Severity
  steps: Record<string, boolean>
}

export type Stored = {
  v: 1
  emails: string[]
  ssoSites: string[]
  gmailSites: string[]
  rankings: Record<string, Ranking>
  progress: Record<string, Progress>
}
