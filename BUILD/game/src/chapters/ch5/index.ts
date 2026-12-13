/* CH5《捷徑》對外介面：單一根元件＋旗標型別與資料載入輔助。接線步驟見 INTEGRATION.md。 */
export { Ch5Chapter } from './Ch5Chapter'
export type { Ch5ChapterProps, Ch5Stage } from './Ch5Chapter'
export type { Ch5Flags, Ch5FlagsIn } from './flags'
export { CH5_FLAGS_KEY, loadCh5Inputs } from './flags'
export { hasSp5, loadSp5 } from './data'
