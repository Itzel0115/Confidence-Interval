// 紅隼簡報的字（R2：賣方把它包裝成「旅客行為辨識 AI」的產品發表簡報）。
// 定稿在 Claude 文件〈CH2 台詞工作稿〉的「紅隼簡報的文字」分頁，一字不改；簡報桌、檔案桌近讀、工作站左螢幕都從這裡取字。
// 不能動：兩個比率的名稱與 93%、0.2%（R 題選項同名）、P5_CLAIM（K049 的根據）、「經嚴格驗證」（K140 處長會念）。
// 簡報上不出現任何其他數字（頁碼除外），也不寫測過多少人。
import { P5_CLAIM } from './desk'

/** 封面：沿用 A85a，程式只排這幾行字（兩行副標待製作人逐字確認） */
export const DECK_COVER = { brand: 'KESTREL', name: '紅隼', lines: ['旅客行為辨識 AI', '只看差旅紀錄，就能認出情報員'] } as const

/** 每頁頁尾（頁碼另排，只留一個數字） */
export const DECK_FOOT = '僅供受邀買家閱覽'

export type DeckArt = 'deck1' | 'deck2' | 'deck3' | 'deck4'
/** 第 1～4 頁：上半是圖（3:2），下半是大標和內文 */
export const DECK_PAGES: { title: string; body: string; art: DeckArt }[] = [
  { title: '情報員也要出差', body: '他們跟一般商務旅客搭同一班飛機、住同一家飯店。您的調查人員沒辦法把每一位旅客都查一遍。', art: 'deck1' },
  { title: '把差旅紀錄交給紅隼', body: '紅隼是一套 AI。您每週給它這三種紀錄，它每週給您一份名單，上面是它認出來的人。', art: 'deck2' },
  {
    title: '七個特徵，一個判斷',
    body: '紅隼不看單一欄位，它看的是行為的整體輪廓。人可以換名字、換護照，行為卻很少改。模型細節是本公司的核心技術，只在交付當天交給買家。',
    art: 'deck3',
  },
  { title: '它很少猶豫', body: '紅隼已經在港區試行。面對真正入境的商務旅客，它對每一個人都給得出明確的答案。它不用休息，也不會被收買。', art: 'deck4' },
]

/** 第 2 頁圖上三條線起點旁的小字；top 是原圖三條線的起點高度（y≈204、495、758／1024） */
export const DECK_FEED: { label: string; top: number }[] = [
  { label: '入境紀錄', top: 204 / 1024 },
  { label: '飯店訂房', top: 495 / 1024 },
  { label: '付款紀錄', top: 758 / 1024 },
]

/** 第 5 頁：兩個比率是主角（93% 最大），賣方宣稱一行小字，徽章在角落 */
export const DECK_P5 = {
  title: '港區試行成績',
  rates: [
    { label: '情報人員辨識率', value: '93%', share: 0.93 },
    { label: '一般旅客誤報率', value: '0.2%', share: 0.002 },
  ],
  claim: P5_CLAIM,
  seal: '經嚴格驗證',
} as const

/** 某一頁印在紙上的全部文字（依畫面上的順序；給檢查與 QA 比對用） */
export function deckPageText(n: number): string[] {
  if (n === 0) return [`${DECK_COVER.brand}${DECK_COVER.name}`, ...DECK_COVER.lines]
  if (n === 5) {
    const [a, b] = DECK_P5.rates
    return [DECK_P5.title, a.value, a.label, b.value, b.label, DECK_P5.claim, DECK_P5.seal, DECK_FOOT, '5']
  }
  const p = DECK_PAGES[n - 1]
  return [...(n === 2 ? DECK_FEED.map((f) => f.label) : []), p.title, p.body, DECK_FOOT, String(n)]
}
