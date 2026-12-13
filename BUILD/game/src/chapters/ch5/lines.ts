/* CH5 程式內補充台詞（劇本 ch5_script.json 之外的旗標變體與補救句）：合併進本章巢狀 EngineProvider 的劇本。 */
import type { ScriptFile, ScriptLine, Speaker } from '../../data/types'

const L = (id: string, scene: string, branch: string, speaker: Speaker, zh: string, en: string, phone = false): ScriptLine => ({
  id,
  scene,
  branch,
  speaker,
  radio: phone,
  audio_fx: phone ? 'phone' : 'room',
  expression: speaker === 'OSCAR' ? 'calm' : null,
  panel: null,
  zh,
  en_draft: en,
  en_final: null,
  voice_direction: '',
})

export const CH5_EXTRA_LINES: ScriptLine[] = [
  L('CH5_X02_GV7OFF', 'B02_SHORTCUT', 'gv7_off', 'MILO', '左邊那排開關，先把 GV-7 那一個關掉看看。', 'Flip the GV-7 switch on the left first. Just that one.'),
  L('CH5_X06_AUTO', 'B06_HASH', 'auto', 'MILO', '我照建檔規則拼一次：LIND，直線，OSCAR，直線，1972-06-02。', 'Let me spell it by the rule: LIND, bar, OSCAR, bar, 1972-06-02.'),
  L('CH5_X07_LUCK_MILO', 'B07_BLUE_ROOM', 'luck', 'MILO', '妳那晚就在筆記上替藍廳記了一筆「太順」。現在可以把那個問號換成數字了。', 'You flagged the Blue Room as too smooth that night. Time to turn the question mark into a number.'),
  L('CH5_X07_LUCK_VERA', 'B07_BLUE_ROOM', 'luck', 'VERA', '那時候只是直覺。現在把每一手的公平勝率帶進去。', 'It was only a hunch then. Now I plug in each hand\'s fair odds.'),
  L('CH5_X07_NOLUCK_MILO', 'B07_BLUE_ROOM', 'no_luck', 'MILO', '那晚沒人覺得奇怪，9 連勝看起來就像手氣。', 'Nobody blinked that night. Nine wins looked like a hot hand.'),
  L('CH5_X07_NOLUCK_VERA', 'B07_BLUE_ROOM', 'no_luck', 'VERA', '手氣不會每一手都剛好贏在不該贏的那邊。算給你看。', 'A hot hand does not keep winning on the side it should lose. Watch.'),
  L('CH5_X09_EV4_MILO', 'B09_FINK', 'ev4', 'MILO', '還有一張：他在主賭廳沒贏到 20,000，邀請卡照樣送來了。這張也放上天平。', 'One more card: he never reached twenty thousand, and the invitation came anyway. Put it on the scale.'),
  L('CH5_X09_EV4_VERA', 'B09_FINK', 'ev4', 'VERA', '四張全算，假說一的事後機率只有 0.015，不到五十分之一。拿掉最強的第一張，最壞也只有 0.081，還不到 10%。', 'All four cards: H1 drops to 0.015, under one in fifty. Pull the strongest card and the worst case is 0.081, still under ten percent.'),
  L('CH5_X09_MERGE_FINK', 'B09_FINK', 'merge', 'FINK', '合併成一張也是一種回答。不過我更想看最壞的數字。', 'Merging them is one answer. I would rather see the worst case.'),
  L('CH5_X09_REFUSE_FINK', 'B09_FINK', 'refuse', 'FINK', '妳不回答，我們只好同意彼此不同意。這句話我不會寫進審查紀錄。', 'If you will not answer, we agree to disagree. That does not go in my record.'),
  L('CH5_X09_REFUSE_RAINER', 'B09_FINK', 'refuse', 'RAINER', '別吵。把第一張拿掉再算一次，我要看最壞的數字。', 'Enough. Drop the first card and run it again. I want the worst number.'),
  L('CH5_X15_HUNT', 'B15_CAR', 'hunt', 'MILO', '等一下。攝影機上那台車四十分鐘沒動過，追兵不會這樣等人。', 'Wait. That car has not moved in forty minutes. Hunters do not wait like that.'),
  L('CH5_X15_ONE', 'B15_CAR', 'one_intel', 'MILO', '只有一條情報的話，看起來像守。多看一條再決定也來得及。', 'With one card it looks like a guard. There is time for one more.'),
]

export function mergeCh5Script(base: ScriptFile): ScriptFile {
  return { ...base, lines: [...base.lines, ...CH5_EXTRA_LINES] }
}
