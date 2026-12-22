// 哪個場景放哪一首。null＝刻意安靜，只留雨聲與音效；沒列的階段由該章元件自己決定。
import type { Phase } from '../../engine'
import type { Cue } from './score'

export type CueAt = [Cue, number] | null

export const PHASE_CUE: Partial<Record<Phase, CueAt>> = {
  START: ['title', 0], COLD_OPEN: ['title', 0], HUB_ARRIVE: ['duty', 0],
  WORKSTATION_BOOT: ['duty', 0], FIRST_CONTACT: ['duty', 1], PLATFORM_ASSESS: ['duty', 1], LIFT_OK: ['duty', 1],
  LIFT_WRONG: ['duty', 2], REMEDY_RT: ['duty', 2], EXIT_SEG1: ['duty', 1], ROUTE_DECISION: ['duty', 1],
  EXIT_ARCADE: ['duty', 1], EXIT_HARBOR: ['duty', 2],
  // 每章的收尾到結算卡都是主題曲
  // 咖啡館揭牌：劇本要的是「純雨聲」，等標題卡主題才進來
  CAFE_REVEAL: null, TITLE_CARD: ['title', 0], HUB_EPILOGUE: ['title', 0], SUMMARY_CARD: ['title', 0],
  CH2_OPENING: ['title', 0], CH2_HUB_BRIEF: ['duty', 0], CH2_WS_KESTREL: ['duty', 1], CH2_HUB_NOTEBOOK: ['duty', 0], CH2_WS_CALIB: ['duty', 1], CH2_SUMMARY: ['title', 0],
  CH3_OPENING: ['title', 0], CH3_WS_MAIN: ['casino', 0], CH3_CORRIDOR: ['casino', 1], CH3_WS_BLUE: ['casino', 1], CH3_HUB_EPILOGUE: ['title', 0], CH3_SUMMARY: ['title', 0],
  CH4_OPENING: ['title', 0], CH4_HUB_BRIEF: ['duty', 0], CH4_WS_SHIP: ['duty', 2], CH4_WS_HARBOR: ['duty', 2], CH4_HUB_EPILOGUE: ['title', 0], CH4_SUMMARY: ['title', 0],
}

/** 第五、六章只有一個 phase，改看章內的幕 */
export const STAGE_CUE: Record<string, CueAt> = {
  'ch5:OPENING': ['title', 0], 'ch5:HUB_OPEN': ['duty', 0], 'ch5:WS_MAIN': ['duty', 1], 'ch5:HUB_EPILOGUE': ['title', 0], 'ch5:SUMMARY': ['title', 0],
  'ch6:OPENING': ['title', 0], 'ch6:ACT_6A': ['duty', 0], 'ch6:ACT_6B': ['briefing', 0], 'ch6:ACT_6C': ['duty', 1], 'ch6:ACT_6D': ['duty', 1], 'ch6:ACT_6E': ['duty', 2], 'ch6:SUMMARY': ['dawn', 0],
}
