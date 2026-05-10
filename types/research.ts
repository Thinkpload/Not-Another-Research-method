export type ResearchStatus = 'in_progress' | 'completed'

export interface ResearchSession {
  id: string
  user_id: string
  topic: string
  goal: string
  region: string | null
  status: ResearchStatus
  created_at: string
  updated_at: string
  steps?: ResearchStep[]
}

export interface ResearchStep {
  id: string
  session_id: string
  step_number: number // 1-5, 6 = final
  content: string | null
  sources: Source[] | null
  completed_at: string | null
}

export interface Source {
  title: string
  url: string
}

export type StepStatus = 'pending' | 'streaming' | 'completed' | 'refining'

export interface StepState {
  stepNumber: number
  status: StepStatus
  content: string
  sources: Source[]
}

export interface RefineRequest {
  instruction: string
  type: 'deepen' | 'rephrase'
}
