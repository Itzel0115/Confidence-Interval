export { Ch4Opening } from './Ch4Opening'
export { Ch4Workstation, Ch4Epilogue } from './Ch4Workstation'
export { Ch4Office } from './Ch4Office'
export { Ch4Summary } from './Ch4Summary'
export { registerCh4Comics } from './Ch4Comics'
export { hasSp4, setSp4Truth } from './data'
export type { Sp4Truth } from './data'
export { useStartCh4, loadCh3Flags } from './start'
import { registerChapterEntry } from '../entries'
import { hasSp4 } from './data'
import { useStartCh4 } from './start'

registerChapterEntry(4, { useStart: useStartCh4, ready: hasSp4 })
