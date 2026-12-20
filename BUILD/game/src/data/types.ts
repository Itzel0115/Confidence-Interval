export type Cand = 'A' | 'B' | 'C'
export type Ev = 'E1' | 'E2' | 'E3' | 'E4'
export type Expression = 'calm' | 'listening' | 'weary'
export type AudioFx = 'radio' | 'pa' | 'phone' | 'room'
export type Speaker = 'OSCAR' | 'VERA' | 'MILO' | 'RAINER' | 'PA' | 'TEODOR' | 'FINK' | 'VDB' | 'ROCHE' | 'NOOR' | 'DEALER' | 'OLDMAN' | 'HOSTESS' | 'SABINE' | 'DASK' | 'PELL' | 'AALTO' | 'BENNO' | 'SELWYN' | 'KROLL' | 'LINE' | 'CONCIERGE'
export type TimeMode = 'standard' | 'relaxed' | 'untimed'
export type ExitClass = 'N' | 'S' | 'R' | 'C'

export interface ScriptLine {
  id: string
  scene: string
  branch: string
  speaker: Speaker
  radio: boolean
  audio_fx: AudioFx
  expression: Expression | null
  panel: string | null
  zh: string
  en_draft: string
  en_final: string | null
  voice_direction: string
}

export interface ScriptFile {
  script_version: string
  chapter: string
  set_piece: string
  voice_cast: Partial<Record<Speaker, { name: string; direction: string }>>
  lines: ScriptLine[]
}

export type ProbMap = Partial<Record<Cand, number>>

export interface EvidenceInfo {
  label: string
  source: 'OSCAR' | 'MILO'
  cost_s: number
  p_courier: number
  p_not_courier: number
  obs: Record<Cand, 0 | 1>
  group: string | null
  lr_yes: number
  lr_no: number
}

export interface Truth {
  meta: { version: string; model: string; icon_grid_seed: number }
  platform: {
    candidates: Record<Cand, { desc: string }>
    prior: Record<Cand, number>
    deadline_s: number
    think_scale: number
    evidence: Record<Ev, EvidenceInfo>
    joint_e2_e3: Record<string, [number, number]>
    posteriors: Record<string, ProbMap>
    posteriors_independent_ref: Record<string, ProbMap>
    posteriors_fully_dependent_ref: Record<string, ProbMap>
    remedy_exclude_C: Record<string, ProbMap>
    remedy_exclude_A: Record<string, ProbMap>
    prior_expected_hit_rate: Record<string, number>
    prior_expected_hit_rate_independent_e23: number
  }
  remedy: {
    total_s: number
    accessible_total_s: number
    chip_s: number
    pick_s: number
    probe_s: number
    auto_takeover_at_s: number
    player_action_min_s: number
  }
  exit: {
    p0: number
    threshold: number
    lr: Record<ExitClass, number>
    class_label: Record<ExitClass, string>
    sequences: Record<'arcade_R' | 'harbor_R' | 'arcade_S' | 'harbor_S', number[]>
  }
  summary_lines: Record<'A' | 'B' | 'C', string>
  tram_log: {
    seed: number
    late_threshold_min: number
    day: number[]
    delay_min: number[]
    summary: { n: number; late_count: number; ontime_rate: number; max_delay: number; mean_delay: number } & Record<string, number>
  }
  r_lab: {
    vectors: Record<string, [number, number, number]>
    vectors_exact: Record<string, [string, string, string]>
    evidence_vector: Record<Ev, string>
    prior_e1_exact: string[]
    exit_odds0_exact: string
  }
}
