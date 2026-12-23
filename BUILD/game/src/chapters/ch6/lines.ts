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
  ['CH6L_6A_FINK_TWO', 'FINK', '柯倫小姐，我說過要兩個。若是只有認錯一個人，羅許道個歉就收場了。', 'Ms. Coren, you just agreed: at least two. Put everything on one man and Roche only has to apologize.'],
  ['CH6L_6A_SOMM', 'OSCAR', '可惜，他從來不會忘記哪位客人點過什麼酒，會是很好的情報員。', 'Three records only get André to 0.57. A pity. He never forgets who ordered what; he would make a fine spy.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6A_ROCHE', 'MILO', '把老闆認成情報員，我喜歡！可是他一被點名，海爾第一個就會去翻他的訂位。', 'Flagging the boss as a spy. I love it. Sabine will open his file within twenty seconds, though.'],
  ['CH6L_6A_SENT', 'MILO', '審查官簽好了，我現在一筆一筆送進灰鷗！到八點大概要吃掉兩個三明治。', 'Batch sent. From now to eight I import them one by one. Probably two sandwiches.'],
  ['CH6L_6A_SYNC_FAIL', 'OSCAR', '沒趕上的就算了，晚宴上我多說幾句話補回來。', 'Understood. Then I will have to say a few more words tonight.', { radio: true, fx: 'radio', expr: 'listening' }],
  // 6B
  ['CH6L_6B_KROLL_NOT', 'ROCHE', '這位是我的保全主管克羅爾，我對他有把握，就像對紅隼一樣。', 'My head of security. I trust him as much as I trust Kestrel.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_PELL_LOW', 'PELL', '我一年飛 24 趟，紅隼還嫌我不夠可疑？', '0.35? I fly twenty-four times a year.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I1', 'OSCAR', '容我說，我被冒犯了。不過今晚被冒犯的不只我一個，這讓我好過一點。', 'If I may, I am offended. But I am not the only one offended tonight, which helps.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I1_EARLY', 'ROCHE', '每一位被認出來的人都這麼說，林德先生。', 'Everyone who is recognized says that, Mr. Lind.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I2', 'OSCAR', '羅許先生，既然要證明紅隼是準確的，何不現在重新抓一次訂位，把桌上的人再跑一遍？包括我。', 'Sir, if it is proof you want, why not re-sync now and run everyone aboard again? Including me.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I2_ROCHE', 'ROCHE', '當然可以，海爾小姐，麻煩妳再抓一次。', 'Of course.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I3', 'OSCAR', '容我請教，昨晚在圖書室，簡報上的 93% 是用 0.50 的門檻算的，今晚為什麼用 0.80？', 'May I ask. Your slides said ninety-three percent; that was at a 0.50 threshold. Why 0.80 tonight?', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6B_I3_DASK', 'DASK', '他說得對，昨晚那個 93%，簡報上寫的門檻是 0.50。', 'He is right. Last night the slides gave the 93 percent at a threshold of 0.50.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_I3_NONE', 'ROCHE', '各位看，門檻改了，結果也一樣。', 'You see, the threshold does not matter.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_SAFETY', 'VDB', '羅許，我們協會不買一台還要人替它解釋的 AI，我先失陪了。', 'The North Sea Underwriters do not buy a machine that needs explaining, Casimir. I will excuse myself.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_SAFETY_SELWYN', 'SELWYN', '夫人不買，我也不買。', 'No sale.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_DESSERT', 'ROCHE', '各位，甜點還是會上的，請慢用。', 'Ladies and gentlemen, dessert will still be served. Please enjoy.', { radio: true, fx: 'radio' }],
  ['CH6L_6B_OVER', 'FINK', '柯倫小姐，拍賣已經垮了，再多說一句，只會讓羅許知道是有人在推。', 'Ms. Coren, the cake has already fallen. No need to push it again.'],
  ['CH6L_6B_REMEDY_NEED', 'VERA', '奧斯卡，還不夠，接下來要說什麼我會告訴你。', 'Not enough. At least two absurd flags and five points of damage. Remedies are on the right.'],
  // 6C
  ['CH6L_6C_LOCK', 'MILO', '帳戶鎖住了，我趁這半分鐘吃一口三明治。', 'Number two is locked. Grey Gull is running its night index; thirty more seconds. Don’t look at me, I’m eating.', { fx: 'room' }],
  ['CH6L_6C_SIT_KROLL', 'OSCAR', '克羅爾，今晚的甜點是巧克力的，坐一下吧。', 'Bastian. The dessert is chocolate. Sit for a moment?', { radio: true, fx: 'radio', expr: 'listening' }],
  ['CH6L_6C_SIT_ROCHE', 'ROCHE', '林德先生，甜點還合口味嗎？三年前我買下安布拉飯店，只把主廚帶走。', 'Mr. Lind, is the dessert to your taste? The Ambra’s chef. I took him with me when I bought the hotel.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_STALL1', 'OSCAR', '佩爾先生，您花大錢來買紅隼，不先請它重算一次您自己的分數嗎？', 'Mr. Pell, 0.35. If I may, with your itinerary that score is an insult.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6C_STALL1_PELL', 'PELL', '對啊！羅許，叫海爾小姐現在就重算我的分數！', 'Right? Casimir, I demand my score be rerun. Now.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_STALL2', 'OSCAR', '少校，資料是您親手鎖的，出了這種事，不請海爾小姐下來說清楚嗎？', 'Colonel, may I ask whether your side is still bidding tonight?', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6C_STALL2_SELWYN', 'DASK', '沒錯，羅許，叫她馬上下來解釋！', 'Ask Roche.', { radio: true, fx: 'radio' }],
  ['CH6L_6C_NONE', 'MILO', '她翻得到的全是舊票，我們沒有要撤的。', 'No imported records to roll back. Everything she can open tonight is old tickets.', { fx: 'room' }],
  ['CH6L_6C_START', 'VERA', '米洛，照這個順序開始撤。奧斯卡，等我說，你再讓同桌的買家去找海爾，替米洛拖一點時間。', 'Milo, start rolling back in this order. Oscar, the stall cards are yours; wait for my word.'],
  // 6D
  ['CH6L_6D_PULL_C', 'OSCAR', '拿到了，比一份週日版的報紙還重，外殼上寫著主檔。', 'Heavy. Heavier than a Sunday paper.', { radio: true, fx: 'radio', expr: 'calm' }],
  // 6E
  ['CH6L_6E_R1_C', 'OSCAR', '我逃命從來不往上走，她大概也沒想到我會往大賭廳去。', 'Upstairs. I never go up. Which is why I am going up.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_R1_LUCK', 'OSCAR', '前面有兩個保全，剛好轉頭看另一邊，我就過去了。', 'Two men at the bottom of the stairs, looking the other way. My luck is still with me tonight.', { radio: true, fx: 'radio', expr: 'listening' }],
  ['CH6L_6E_R2_PLAIN', 'OSCAR', '有個保全攔住我，對講機掉在地上，我撿起來雙手還他，趁他道謝那一秒走掉了。', 'Someone stopped me at the stairs. I picked up his radio, handed it back with both hands, and was gone in that second.', { radio: true, fx: 'radio', expr: 'weary' }],
  ['CH6L_6E_R2_ADA', 'VERA', '奧斯卡，她現在猜的不是你會怎麼走，是我會叫你怎麼走。', 'She is guessing me, not you.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_A', 'VERA', '奧斯卡，骰子說前門，走吧。', 'Front door. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_B', 'VERA', '奧斯卡，骰子說補給門，走吧。', 'Supply door. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_DIE_C', 'VERA', '奧斯卡，骰子說引水梯，走吧。', 'Pilot ladder. Go.', { radio: true, fx: 'radio' }],
  ['CH6L_6E_TIMEOUT', 'OSCAR', '妳沒出聲，我照老習慣，走看得到水的補給門。', 'I will take the supply door. I can see the water.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_EXIT_SUPPLY', 'OSCAR', '我從補給門下來了，結果還是往水邊走，不過這次是骰子叫我去的，不算。', 'The supply door. I still went toward the water. The die sent me, so it does not count.', { radio: true, fx: 'radio', expr: 'calm', panel: 'il_sp6_07_gangway_exit' }],
  ['CH6L_6E_EXIT_PILOT', 'OSCAR', '引水梯有 9 公尺高，又在下雨，我這雙手套要換了。', 'Pilot ladder, nine meters, rain. I will need new gloves.', { radio: true, fx: 'radio', expr: 'weary', panel: 'il_sp6_07_gangway_exit' }],
  ['CH6L_6E_LAUNCH_OK', 'OSCAR', '夫人，您先走，我繞開保全，三分鐘就到，解釋我會講完的。', 'Madam, three minutes.', { radio: true, fx: 'radio', expr: 'calm' }],
  ['CH6L_6E_PIER', 'OSCAR', '我站在九號碼頭上了，雨還沒停。', 'Pier Nine. It is raining.', { radio: true, fx: 'radio', expr: 'calm', panel: 'il_sp6_07_gangway_exit' }],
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
