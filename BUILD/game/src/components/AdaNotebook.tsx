// 艾達的筆記本（全六章頂欄常駐 [N]）：沿用既有牛皮紙檔案夾（A94）、手撕筆記紙（A87）與 15 位人物肖像，隨章節漸進解鎖不爆雷。
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { useEngine } from '../engine'

interface CharacterEntry {
  id: string
  unlockCh: 1 | 2 | 3 | 4 | 5
  name: string
  portrait: string
  portraitPos?: string
  role: (ch: number) => string
  relation: (ch: number) => string
  note: (ch: number) => string
}

const FOLDER_SRC = './assets/ch2desk/ch2_folder_open_A94.webp'
const PAPER_SRC = './assets/ch2desk/ch2_concierge_note_A87.webp'

const CHARACTERS: CharacterEntry[] = [
  {
    id: 'ada',
    unlockCh: 1,
    name: '艾達・柯倫',
    portrait: './assets/portraits/bust_ada_calm.webp',
    portraitPos: '50% 18%',
    role: () => '第四處・2304 室分析師',
    relation: (ch) =>
      ch <= 1
        ? '臨時接下提奧多的北側工作站，戴上耳機在遠端支援月台任務。'
        : '駐守 2304 室三聯螢幕，透過耳機與 R 分析終端指揮整起子午線行動。',
    note: () => '不靠猜測下判斷。先把數字算清楚，再決定要對耳機另一頭說什麼。',
  },
  {
    id: 'oscar',
    unlockCh: 1,
    name: '奧斯卡・林德',
    portrait: './assets/portraits/portrait_oscar_calm.webp',
    portraitPos: '50% 16%',
    role: () => '現場搭檔・前安布拉飯店首席禮賓',
    relation: (ch) =>
      ch <= 1
        ? '在鐘樓站三號月台戴著耳機，負責辨識並攔下賭場交貨人。'
        : ch === 2
          ? '準備登上停泊在九號碼頭的《子午線號》，追查記憶卡裡的《紅隼》名單。'
          : '獨自深入《子午線號》賭廳、圖書室與船長晚宴，只透過耳機與我連線。',
    note: (ch) =>
      ch <= 1
        ? '眼光很利、習慣自己看鞋與細節；但直覺不一定每次都準，得先校準他的說法。'
        : '嘴上說著照自己的方式辦事，真遇上拿不準的事，還是會等我這頭算完才動手。',
  },
  {
    id: 'milo',
    unlockCh: 1,
    name: '米洛',
    portrait: './assets/portraits/portrait_milo.webp',
    portraitPos: '50% 18%',
    role: () => '第四處・技術支援',
    relation: (ch) =>
      ch <= 1
        ? '負責調閱港區閘口監視畫面與即時通訊線路。'
        : '一路協助處理記憶卡影像、船上監控與灰鷗訂位系統的技術窗口。',
    note: () => '少話、手腳快，總能在截止前幾秒把能用的資料塞進我的終端裡。',
  },
  {
    id: 'teodor',
    unlockCh: 1,
    name: '提奧多',
    portrait: './assets/portraits/portrait_teodor_phone.webp',
    portraitPos: '50% 20%',
    role: () => '第四處・資深分析師（前輩）',
    relation: (ch) =>
      ch <= 1
        ? '原本值班的分析師，因突發狀況送醫，桌上留下一張沒寫完的便條。'
        : ch <= 5
          ? '住院休養中，卻曾在抽屜與舊紀錄裡留下不少關於奧斯卡與賭場的線索。'
          : '住院休養後準備歸隊，北側工作站的舊主，一直最懂奧斯卡的脾氣。',
    note: () => '字跡寫到最後一筆斜下去。看起來隨興，其實每條提醒都藏著多年累積的規矩。',
  },
  {
    id: 'rainer',
    unlockCh: 2,
    name: '賴納處長',
    portrait: './assets/portraits/portrait_rainer.webp',
    portraitPos: '50% 18%',
    role: () => '第四處處長',
    relation: (ch) =>
      ch <= 2
        ? '審閱籌碼牌裡取出的《紅隼》簡報與價目表，要求二十分鐘內給出風險評估。'
        : '核准登船調查與後續應對方案的最高負責人，只看能站得住腳的證據。',
    note: () => '不愛聽冗長解釋，但只要把前提與代價攤平講清楚，他會扛住上頭的壓力。',
  },
  {
    id: 'roche',
    unlockCh: 2,
    name: '羅許',
    portrait: './assets/portraits/portrait_roche.webp',
    portraitPos: '50% 18%',
    role: () => '《子午線號》船東・霍芬港區商界人士',
    relation: (ch) =>
      ch <= 3
        ? '名下郵輪停泊在九號碼頭，週日將於船上私人場合兜售《紅隼》完整授權。'
        : '在船上主辦《紅隼》技術說明會與船長晚宴，把系統包裝成萬無一失的賣品。',
    note: () => '講究排場、眼神算計得很深，對自家船上任何一點風吹草動都極為警覺。',
  },
  {
    id: 'vanderbilt',
    unlockCh: 3,
    name: '范德堡夫人',
    portrait: './assets/portraits/portrait_vanderbilt.webp',
    portraitPos: '50% 18%',
    role: () => '海事承保人協會代表',
    relation: (ch) =>
      ch <= 3
        ? '常駐《子午線號》藍廳的重量級座上賓，掌握通往週日船長晚宴的入場機會。'
        : '受邀評估《紅隼》的買方之一，自費請來外部統計專家替她把關。',
    note: () => '極有教養也極難糊弄。她欣賞體面與分寸，絕不接受明顯的敷衍。',
  },
  {
    id: 'kroll',
    unlockCh: 3,
    name: '克羅爾',
    portrait: './assets/portraits/portrait_kroll.webp',
    portraitPos: '50% 18%',
    role: () => '《子午線號》保全主管',
    relation: (ch) =>
      ch <= 3
        ? '盯著大賭廳與藍廳門口的動靜，對每個陌生面孔都記得一清二楚。'
        : '負責全船巡邏、門禁與晚宴維安，是奧斯卡在船上最直接的阻礙。',
    note: () => '沉默、守規矩、只聽羅許的命令。一旦懷疑誰，不會輕易放手。',
  },
  {
    id: 'andre',
    unlockCh: 3,
    name: '安德烈',
    portrait: './assets/portraits/portrait_andre.webp',
    portraitPos: '50% 18%',
    role: () => '《子午線號》侍酒師',
    relation: (ch) =>
      ch <= 4
        ? '往來藍廳與高層餐廳之間，熟悉船上貴賓的習慣與座位安排。'
        : '負責船長晚宴酒水服務，對整艘船賓客的點單與小動作瞭若指掌。',
    note: () => '安靜得像背景的一部分，偏偏船上最值錢的細碎消息常從酒櫃旁流出來。',
  },
  {
    id: 'haier',
    unlockCh: 4,
    name: '海爾',
    portrait: './assets/portraits/portrait_sabine.webp',
    portraitPos: '50% 16%',
    role: (ch) => (ch <= 4 ? '《紅隼》技術說明會主講人' : '《紅隼》系統精算師'),
    relation: (ch) =>
      ch <= 4
        ? '在七層圖書室主持簡報，熟讀阿爾托博士的論文，對每個追問都接得滴水不漏。'
        : '《紅隼》背後的關鍵操盤者，冷靜、講證據，能從細微異常裡反推對手意圖。',
    note: (ch) =>
      ch <= 4
        ? '語速平穩，簡報做得太乾淨了——越是零瑕疵的數字，越要看它藏了哪一頁註腳。'
        : '她是我碰過最難纏的對手。只要我們留下一點固定規律，她就會立刻算穿。',
  },
  {
    id: 'pell',
    unlockCh: 4,
    name: '佩爾',
    portrait: './assets/portraits/portrait_pell.webp',
    portraitPos: '50% 18%',
    role: () => '私人情報顧問公司負責人',
    relation: () => '《紅隼》技術說明會與船長晚宴的潛在買家之一，最在乎系統實戰表現與報價。',
    note: () => '說話直接、耐性有限，對漂亮口號沒興趣，只在乎這套東西值不值這個價錢。',
  },
  {
    id: 'dask',
    unlockCh: 4,
    name: '達斯克少校',
    portrait: './assets/portraits/portrait_dask.webp',
    portraitPos: '50% 18%',
    role: () => '塞爾溫上校副官',
    relation: () => '代表軍方採購線出席說明會與晚宴，負責替上校先探聽技術底細。',
    note: () => '習慣用軍令式的口吻發問，對數字裡任何含糊其詞都會當場挑出來。',
  },
  {
    id: 'selwyn',
    unlockCh: 4,
    name: '塞爾溫上校',
    portrait: './assets/portraits/portrait_selwyn.webp',
    portraitPos: '50% 18%',
    role: () => '軍方採購代表',
    relation: () => '《紅隼》最重要的大買主，行蹤低調，簽字與否決定整場拍賣的成敗。',
    note: () => '很少主動表態，只看現場結果。一旦覺得這套系統不靠譜，就會立刻起身離席。',
  },
  {
    id: 'fink',
    unlockCh: 5,
    name: '芬克',
    portrait: './assets/portraits/portrait_fink.webp',
    portraitPos: '50% 18%',
    role: () => '內部審查官',
    relation: (ch) =>
      ch <= 5
        ? '週日凌晨走進 2304 室簡報桌，逐條審核我們手上的證據與反制理由。'
        : '負責核准並監督週日反制行動的審查官，一筆一劃都要有根據才肯簽字。',
    note: () => '嚴格得近乎冷酷，但只認獨立證據不認私交——能說服他，計畫才算過得了關。',
  },
  {
    id: 'noor',
    unlockCh: 5,
    name: '努爾',
    portrait: './assets/portraits/portrait_noor.webp',
    portraitPos: '50% 18%',
    role: () => '《子午線號》藍廳發牌員',
    relation: () => '在藍廳替范德堡夫人與奧斯卡發牌，是還原當晚藍廳牌局是否公平的關鍵人物。',
    note: () => '手法俐落、神情克制，只看單幾手很難下定論，得把整晚紀錄攤開來算。',
  },
]

const CH_TAG: Record<number, string> = { 1: 'CH1', 2: 'CH2', 3: 'CH3', 4: 'CH4', 5: 'CH5' }

export function AdaNotebook() {
  const { notebookOpen, setNotebookOpen, activeChapter, markNotebookRead } = useEngine()
  const ch = Math.max(1, activeChapter)
  const unlocked = useMemo(() => CHARACTERS.filter((c) => c.unlockCh <= ch), [ch])
  const [selId, setSelId] = useState<string>('ada')

  useEffect(() => {
    if (!notebookOpen) return
    markNotebookRead()
    if (!unlocked.some((c) => c.id === selId)) setSelId(unlocked[0]?.id ?? 'ada')
  }, [notebookOpen, markNotebookRead, unlocked, selId])

  const current = unlocked.find((c) => c.id === selId) ?? unlocked[0]
  const close = () => {
    audio.folderOpen()
    setNotebookOpen(false)
  }

  return (
    <AnimatePresence>
      {notebookOpen && current && (
        <motion.div
          key="ada-notebook"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090F15]/78 p-4 backdrop-blur-[3px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={close}
          data-testid="ada-notebook-backdrop"
        >
          <motion.div
            role="dialog"
            aria-label="艾達的筆記本"
            data-testid="ada-notebook"
            data-unlocked={unlocked.length}
            data-chapter={ch}
            className="relative w-[min(960px,94vw)] max-h-[88vh] select-none"
            style={{ aspectRatio: '1536 / 1024' }}
            initial={{ y: 20, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 16, scale: 0.98, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 攤開牛皮紙檔案夾底圖（A94） */}
            <img
              src={FOLDER_SRC}
              alt=""
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain drop-shadow-[0_26px_60px_rgba(0,0,0,0.82)]"
            />

            {/* 右上標籤耳關閉按鈕 */}
            <button
              onClick={close}
              className="absolute right-[4.4%] top-[4.4%] z-20 bg-[#251E17]/88 px-2.5 py-0.5 font-serif-tc text-[12px] tracking-[0.16em] text-[#EFE6D4] shadow-sm transition-colors hover:bg-[#7A2926]"
              data-testid="ada-notebook-close"
              title="闔上筆記本（N 或 Esc）"
            >
              闔上 [Esc]
            </button>

            {/* 左頁：人物目錄清單 */}
            <div
              className="absolute flex flex-col overflow-hidden"
              style={{ left: '5.5%', top: '11.5%', width: '41.5%', height: '80%' }}
            >
              <div className="shrink-0 border-b border-[#2A2218]/30 pb-2">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-serif-tc text-[20px] font-bold tracking-[0.26em] text-[#221B14]">艾達的筆記本</h2>
                  <span className="font-mono text-[12px] text-[#4E3E2E]">
                    {unlocked.length} / {CHARACTERS.length}
                  </span>
                </div>
                <div className="mt-0.5 font-serif-tc text-[12px] tracking-[0.14em] text-[#4A3C2C]">
                  2304 室人物名錄 ・ 隨案件進展記錄
                </div>
              </div>

              <div className="mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1.5" data-testid="notebook-list">
                {unlocked.map((c) => {
                  const active = c.id === current.id
                  const isNew = ch >= 2 && c.unlockCh === Math.min(ch, 5)
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        if (c.id !== current.id) audio.paperFlip()
                        setSelId(c.id)
                      }}
                      data-testid={`nb-char-${c.id}`}
                      aria-current={active ? 'true' : undefined}
                      className={`group flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? 'bg-[#251E17]/88 text-[#F2E9D8] shadow-[0_3px_10px_rgba(0,0,0,0.28)]'
                          : 'bg-[#EDE3CE]/45 text-[#241D16] hover:bg-[#EDE3CE]/78'
                      }`}
                    >
                      <div className="h-8 w-8 shrink-0 overflow-hidden bg-[#1A2026] ring-1 ring-[#2B2219]/35">
                        <img
                          src={c.portrait}
                          alt=""
                          draggable={false}
                          className="h-full w-full object-cover"
                          style={{ objectPosition: c.portraitPos ?? '50% 18%' }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-serif-tc text-[14px] font-bold tracking-[0.1em]">{c.name}</span>
                          {isNew && (
                            <span
                              className={`shrink-0 px-1 font-mono text-[12px] leading-tight ${
                                active ? 'bg-[#C8A679]/25 text-[#E8CFA1]' : 'bg-[#7A2926]/15 text-[#7A2926]'
                              }`}
                            >
                              新
                            </span>
                          )}
                        </div>
                        <div className={`truncate font-serif-tc text-[12px] ${active ? 'text-[#C8BFA8]' : 'text-[#524334]'}`}>
                          {c.role(ch)}
                        </div>
                      </div>
                      <span className={`shrink-0 font-mono text-[12px] ${active ? 'text-[#C8A679]' : 'text-[#5C4B39]/80'}`}>
                        {CH_TAG[c.unlockCh]}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="mt-2 shrink-0 border-t border-[#2A2218]/20 pt-1.5 font-serif-tc text-[12px] text-[#3F3326]/85">
                按 N 或 Esc 闔上檔案夾
              </div>
            </div>

            {/* 右頁：手撕暖米白筆記紙（A87）＋人物肖像與艾達筆記 */}
            <div
              className="absolute flex items-center justify-center"
              style={{ left: '52.2%', top: '10.2%', width: '42.4%', height: '79.5%' }}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: 0.18 }}
                  className="relative h-full w-full"
                  data-testid="notebook-detail"
                  data-char={current.id}
                >
                  <img
                    src={PAPER_SRC}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-fill drop-shadow-[0_10px_22px_rgba(10,8,6,0.42)]"
                  />
                  <div className="relative flex h-full w-full flex-col overflow-y-auto px-[12.5%] pb-[10%] pt-[11.5%] text-[#232A30]">
                    {/* 上半：微傾貼角相片 ＋ 姓名與職稱 */}
                    <div className="flex items-start gap-3.5">
                      <div
                        className="relative w-[96px] shrink-0 bg-[#F4EEE1] p-1 shadow-[0_6px_14px_rgba(0,0,0,0.28)]"
                        style={{ transform: 'rotate(-2.2deg)' }}
                      >
                        {/* 頂部紙膠帶壓角 */}
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -top-2 left-1/2 h-3.5 w-10 -translate-x-1/2 rotate-[2deg] bg-[#C8A679]/55"
                        />
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#182128]">
                          <img
                            src={current.portrait}
                            alt={current.name}
                            draggable={false}
                            className="h-full w-full object-cover"
                            style={{ objectPosition: current.portraitPos ?? '50% 18%' }}
                          />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1 pt-1">
                        <div className="inline-block border border-[#7A2926]/55 px-1.5 py-px font-mono text-[12px] tracking-[0.14em] text-[#7A2926]">
                          初登場 {CH_TAG[current.unlockCh]}
                        </div>
                        <h3 className="mt-1.5 font-serif-tc text-[22px] font-bold tracking-[0.14em] text-[#1A2128]">
                          {current.name}
                        </h3>
                        <div className="mt-1 font-serif-tc text-[13px] leading-snug text-[#4F473E]">
                          {current.role(ch)}
                        </div>
                      </div>
                    </div>

                    <div className="my-3 h-px w-full bg-[#232A30]/18" />

                    {/* 與本案關聯 */}
                    <div>
                      <div className="font-serif-tc text-[12px] font-bold tracking-[0.22em] text-[#6E493E]">與本案關聯</div>
                      <p className="mt-1 font-serif-tc text-[13.5px] leading-[1.75] text-[#28313A]">
                        {current.relation(ch)}
                      </p>
                    </div>

                    {/* 艾達的觀察筆記 */}
                    <div className="mt-3.5 border-l-2 border-[#7A2926]/55 bg-[#D8CEBA]/45 px-3 py-2">
                      <div className="font-serif-tc text-[12px] font-bold tracking-[0.22em] text-[#6E493E]">艾達的觀察筆記</div>
                      <p className="mt-1 font-serif-tc text-[13.5px] leading-[1.75] text-[#242D35]">
                        {current.note(ch)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
