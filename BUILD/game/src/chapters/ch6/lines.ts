// CH6 說話者與本章補充台詞：
// - Ch6Speaker 在共用 Speaker 之外加入塞爾溫上校與克羅爾（不改 types.ts，見 INTEGRATION.md）。
// - CH6L_* 為工作站互動流程需要的短句（分支回饋、補救卡、拖延卡），全部遵守 DESIGN_LOCK 人話鐵律與禁用詞表；
//   主線台詞一律取自 public/data/ch6_script.json（與 BUILD/contracts/ch6_script.json 逐位元組相同）。
import { SPEAKER_ZH } from '../../components/Comms'
import type { AudioFx, Expression, ScriptFile, ScriptLine, Speaker } from '../../data/types'

export type Ch6Speaker = Speaker | 'SELWYN' | 'KROLL'
export const CH6_SPEAKER_ZH: Record<Ch6Speaker, string> = {
  ...SPEAKER_ZH,
  SELWYN: '塞爾溫上校',
  KROLL: '克羅爾',
}

/** 共用字幕元件以 SPEAKER_ZH 查名牌：執行期只「補上缺少的」兩位，不覆寫任何既有名稱（接線後可移除）。 */
export function registerCh6Speakers() {
  const map = SPEAKER_ZH as Record<string, string>
  for (const k of ['SELWYN', 'KROLL'] as const) if (!map[k]) map[k] = CH6_SPEAKER_ZH[k]
}

type L = [id: string, speaker: Ch6Speaker, zh: string, en: string, opts?: { radio?: boolean; fx?: AudioFx; expr?: Expression; panel?: string }]
const RAW: L[] = [
  // 6A
  ['CH6L_6A_OPEN', 'OSCAR', '在安布拉，報紙燙平了才能送上樓。今晚每一件事準備好，妳就說燙平了。', 'At the Ambra, a paper went upstairs only once it was ironed. Tonight, when each thing is ready, say ironed.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6A_ADA_IRONED', 'VERA', '燙平了。', 'Ironed.', { radio: true, fx: 'radio' }],
  ['CH6L_6A_FINK_TWO', 'FINK', '柯倫小姐，妳剛剛才同意至少兩個。全押同一個人，羅許只要道歉就收場了。', 'Ms. Coren, you just agreed: at least two. Put everything on one man and Roche only has to apologize.'],
  ['CH6L_6A_SOMM', 'OSCAR', '安德烈 3 筆也只到 0.57，過不了。可惜，他從不忘記誰點了什麼，會是很好的間諜。', 'Three records only get André to 0.57. A pity. He never forgets who ordered what; he would make a fine spy.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6A_ROCHE', 'MILO', '把老闆標成間諜，我喜歡。不過薩賓娜會在 20 秒內打開他的檔案。', 'Flagging the boss as a spy. I love it. Sabine will open his file within twenty seconds, though.'],
  ['CH6L_6A_SENT', 'MILO', '批次送出。從現在到八點，我一筆一筆匯，三明治大概要換兩個。', 'Batch sent. From now to eight I import them one by one. Probably two sandwiches.'],
  ['CH6L_6A_SYNC_FAIL', 'OSCAR', '收到。那我今晚得多說幾句話。', 'Understood. Then I will have to say a few more words tonight.', { radio: true, fx: 'radio', expr: 'listening' }],
  // 6B
  ['CH6L_6B_KROLL_NOT', 'ROCHE', '我的保全主管。我對他的把握，跟對紅隼一樣。', 'My head of security. I trust him as much as I trust Kestrel.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_PELL_LOW', 'PELL', '0.35？我一年飛 24 趟耶。', '0.35? I fly twenty-four times a year.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I1', 'OSCAR', '容我說，我被冒犯了。不過今晚被冒犯的不只我一個，這讓我好過一點。', 'If I may, I am offended. But I am not the only one offended tonight, which helps.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I1_EARLY', 'ROCHE', '每一位被認出來的人都這麼說，林德先生。', 'Everyone who is recognized says that, Mr. Lind.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I2', 'OSCAR', '先生，既然要證明，何不現在重新同步，把船上的人全部跑一遍？包括我，再一次。', 'Sir, if it is proof you want, why not re-sync now and run everyone aboard again? Including me.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I2_ROCHE', 'ROCHE', '當然。', 'Of course.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I3', 'OSCAR', '容我請教。先生的簡報寫 93%，那是 0.50 的門檻。今晚為什麼用 0.80？', 'May I ask. Your slides said ninety-three percent; that was at a 0.50 threshold. Why 0.80 tonight?', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I3_DASK', 'DASK', '他說得對。簡報是 0.50。', 'He is right. The slides said 0.50.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I3_NONE', 'ROCHE', '看，門檻不重要。', 'You see, the threshold does not matter.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_SAFETY', 'VDB', '北海承保人協會不買一台需要解釋的機器，卡西米爾。我先離席了。', 'The North Sea Underwriters do not buy a machine that needs explaining, Casimir. I will excuse myself.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_SAFETY_SELWYN', 'SELWYN', '不買。', 'No sale.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_DESSERT', 'ROCHE', '各位，甜點還是會上的，請慢用。', 'Ladies and gentlemen, dessert will still be served. Please enjoy.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_OVER', 'FINK', '柯倫小姐，蛋糕已經倒了，不必再推一次。', 'Ms. Coren, the cake has already fallen. No need to push it again.'],
  ['CH6L_6B_REMEDY_NEED', 'VERA', '還不夠。至少兩個荒謬指認，傷害五分以上。補救牌在右邊。', 'Not enough. At least two absurd flags and five points of damage. Remedies are on the right.'],
  // 6C
  ['CH6L_6C_LOCK', 'MILO', '第二筆鎖住了，灰鷗在跑夜間索引，多三十秒。不要看我，我在吃東西。', 'Number two is locked. Grey Gull is running its night index; thirty more seconds. Don’t look at me, I’m eating.', { fx: 'room' }],
  ['CH6L_6C_SIT_KROLL', 'OSCAR', '巴斯蒂安。甜點是巧克力的。……坐一下？', 'Bastian. The dessert is chocolate. Sit for a moment?', { radio: true, fx: 'radio', expr: 'listening' }],
  ['CH6L_6C_SIT_ROCHE', 'ROCHE', '林德先生，甜點合口味嗎？安布拉的主廚，我買下飯店時把他也帶走了。', 'Mr. Lind, is the dessert to your taste? The Ambra’s chef. I took him with me when I bought the hotel.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_STALL1', 'OSCAR', '佩爾先生，0.35。容我說，以您的行程，這個分數簡直是侮辱。', 'Mr. Pell, 0.35. If I may, with your itinerary that score is an insult.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6C_STALL1_PELL', 'PELL', '對吧？卡西米爾，我要求重跑我的分數，現在。', 'Right? Casimir, I demand my score be rerun. Now.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_STALL2', 'OSCAR', '上校，容我請教，貴方今晚還出價嗎？', 'Colonel, may I ask whether your side is still bidding tonight?', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6C_STALL2_SELWYN', 'SELWYN', '問羅許。', 'Ask Roche.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_NONE', 'MILO', '沒有需要回滾的補登紀錄。她今晚翻得到的，全是舊票。', 'No imported records to roll back. Everything she can open tonight is old tickets.', { fx: 'room' }],
  ['CH6L_6C_START', 'VERA', '米洛，照這個順序開始回滾。奧斯卡，拖延卡在你那邊，等我的口令。', 'Milo, start rolling back in this order. Oscar, the stall cards are yours; wait for my word.'],
  // 6D
  ['CH6L_6D_PULL_C', 'OSCAR', '好重。比一份週日版的報紙還重。', 'Heavy. Heavier than a Sunday paper.', { radio: true, fx: 'radio', expr: 'calm' }],
  // 6E
  ['CH6L_6E_R1_C', 'OSCAR', '往上。我從來不往上。所以才往上，對吧。', 'Upstairs. I never go up. Which is why I am going up.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_R1_LUCK', 'OSCAR', '樓梯下面有兩個人，正在看另一邊。我的運氣今晚還在。', 'Two men at the bottom of the stairs, looking the other way. My luck is still with me tonight.', { radio: true, fx: 'radio', expr: 'listening' }],
  ['CH6L_6E_R2_PLAIN', 'OSCAR', '樓梯口有人攔住我。我撿起他掉的對講機，雙手遞回去，趁那一秒走掉了。', 'Someone stopped me at the stairs. I picked up his radio, handed it back with both hands, and was gone in that second.', { radio: true, fx: 'radio', expr: 'weary' }],
  ['CH6L_6E_R2_ADA', 'VERA', '她在猜我，不是猜你。', 'She is guessing me, not you.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_A', 'VERA', '前門。走。', 'Front door. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_B', 'VERA', '補給門。走。', 'Supply door. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_C', 'VERA', '引水梯。走。', 'Pilot ladder. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_TIMEOUT', 'OSCAR', '我走補給門。看得到水。', 'I will take the supply door. I can see the water.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_EXIT_SUPPLY', 'OSCAR', '補給門。我還是往水邊走了。是骰子叫我去的，不算。', 'The supply door. I still went toward the water. The die sent me, so it does not count.', { radio: true, fx: 'radio', expr: 'calm', panel: 'il_sp6_07_gangway_exit' }],
  ['CH6L_6E_EXIT_PILOT', 'OSCAR', '引水梯，九公尺，下雨。我的手套要換了。', 'Pilot ladder, nine meters, rain. I will need new gloves.', { radio: true, fx: 'radio', expr: 'weary', panel: 'il_sp6_07_gangway_exit' }],
  ['CH6L_6E_LAUNCH_OK', 'OSCAR', '夫人，我三分鐘到。', 'Madam, three minutes.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_PIER', 'OSCAR', '九號碼頭，在下雨。', 'Pier Nine. It is raining.', { radio: true, fx: 'radio', expr: 'calm', panel: 'il_sp6_07_gangway_exit' }],
  // 終章
  ['CH6L_EP_REPLY', 'VERA', '加權。', 'Weighted.'],
]

export const CH6_LOCAL_LINES: ScriptLine[] = RAW.map(([id, speaker, zh, en, o]) => ({
  id,
  scene: 'CH6_LOCAL',
  branch: 'local',
  speaker: speaker as Speaker,
  radio: !!o?.radio,
  audio_fx: o?.fx ?? (o?.radio ? 'radio' : 'room'),
  expression: o?.expr ?? null,
  panel: o?.panel ?? null,
  zh,
  en_draft: en,
  en_final: en,
  voice_direction: '',
}))

/** 合併本章劇本與補充台詞（CH6_015_VDB 已於合約與資料檔同步為 0.905，與紅隼公式三方一致）。 */
export function buildCh6Script(file: ScriptFile): ScriptFile {
  return { ...file, lines: [...file.lines, ...CH6_LOCAL_LINES] }
}
