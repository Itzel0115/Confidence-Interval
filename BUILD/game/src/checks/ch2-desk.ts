/* CH2 第一段（Batch 3.0-D）：簡報桌 → 擴音電話 → 三筆接送 → 情報牆 → 回座位。
   驗：桌面用到的台詞 id 都在劇本裡且兩份劇本一字不差、進度只往前、讀檔的壞資料不會讓桌面壞掉、
   情報牆的熱區落在 A92 該在的地方、三張抄件的連線都朝碼頭。 */
import { ASK_LABEL, BOARD, DESK_BEATS, DESK_LINES, allDeskLineIds, describeDesk, initialDesk, laterBeat, mapRegion, NOTES, pencilFrom, sanitizeDesk } from '../chapters/ch2/desk'
import { BEATS } from '../chapters/ch2/k31'
import { must, same } from './harness'
import type { Check } from './harness'

export const CH2_DESK_CHECKS: Check[] = [
  {
    name: 'ch2 desk：台詞 id 都在劇本裡，兩份劇本相同',
    run: (ctx) => {
      must(ctx.ch2ScriptContract.replace(/\r\n/g, '\n') === ctx.ch2ScriptPublic.replace(/\r\n/g, '\n'), 'contracts 與 public/data 的 ch2_script.json 不一致')
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const ids = allDeskLineIds()
      for (const id of ids) {
        const l = byId.get(id)
        must(l, `劇本裡沒有 ${id}`)
        must(l.zh && l.zh.trim().length > 0, `${id} 沒有中文`)
        must(!l.zh.includes('——'), `${id} 用了破折號`)
      }
      same(ids.length, new Set(ids).size, '台詞 id 不重複')
      return `${ids.length} 句`
    },
  },
  {
    name: 'ch2 desk：進度只往前',
    run: () => {
      for (const a of DESK_BEATS)
        for (const b of DESK_BEATS) {
          const r = laterBeat(a, b)
          must(DESK_BEATS.indexOf(r) === Math.max(DESK_BEATS.indexOf(a), DESK_BEATS.indexOf(b)), `laterBeat(${a}, ${b}) = ${r}`)
        }
    },
  },
  {
    name: 'ch2 desk：讀檔的壞資料',
    run: () => {
      same(sanitizeDesk(null), null, 'null')
      same(sanitizeDesk({ beat: 'nope' }), null, '未知節點')
      same(sanitizeDesk(initialDesk()), initialDesk(), '初始值原樣保留')
      const d = sanitizeDesk({ beat: 'wall', page: 9, seen: { p5: 1 }, fields: ['dest', 'x'], linked: true, asked: ['supper', 'zz'] })
      must(d, '可用的部分要保留')
      same(d.page, 0, '頁碼超出範圍歸零')
      same(d.seen, { p5: true, price: false, ship: false, roche: false }, 'seen 補齊')
      same(d.fields, ['dest'], '只留已知欄位')
      same(d.linked, false, '沒釘上就不能已連線')
      same(d.asked, ['supper'], '只留已知問題')
      for (const b of DESK_BEATS) must(describeDesk('CH2_HUB_BRIEF', { ...initialDesk(), beat: b }).length > 0, `${b} 沒有存檔說明`)
    },
  },
  {
    name: 'ch2 desk：情報牆熱區與連線',
    run: () => {
      same(mapRegion({ x: BOARD.pier.x, y: BOARD.pier.y }), 'jetty', '碼頭落點在長堤上')
      same(mapRegion({ x: 200, y: 180 }), 'airport', '跑道')
      same(mapRegion({ x: 480, y: 360 }), 'town', '舊城')
      same(mapRegion({ x: 1200, y: 600 }), 'none', '右下海面')
      same(NOTES.length, BOARD.notes.length, '三張抄件三個位置')
      for (const n of NOTES) same(n.dest, '九號碼頭', `${n.hotel} 的目的地`)
      BOARD.notes.forEach((b, i) => {
        must(b.y + b.h <= 576, `第 ${i + 1} 張抄件壓到字幕帶`)
        const p = pencilFrom(i)
        must(p.len > 100 && p.deg > -90 && p.deg < 90, `第 ${i + 1} 條線方向不對（${p.deg.toFixed(1)}°）`)
      })
    },
  },
  {
    name: 'ch2 desk 3.0-E：返工單的中文台詞與說話者',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const O = 'OSCAR'
      const want: [string, string, string][] = [
        ['CH2_002b', 'MILO', '艾達，處長 10 分鐘前就來了。'],
        ['CH2_002c', 'VERA', '事情很嚴重嗎？'],
        ['CH2_002d', 'MILO', '不知道耶，他連我的三明治都沒叫我收起來。'],
        ['CH2_B005', 'MILO', '奧斯卡在線上了，要接進來嗎？'],
        ['CH2_B006a', 'RAINER', '還有這張價目表，妳看看他們打算賣多少錢。'],
        ['CH2_B006b', 'VERA', '這張價目表上沒有印價錢。'],
        ['CH2_B006c', 'MILO', '對啊，我還以為是印表機壞掉，重印了三次。'],
        ['CH2_B006d', 'VERA', '這上面寫只賣一份？'],
        ['CH2_B006e', 'RAINER', '對，只賣給一個買家。'],
        ['CH2_B006f', 'VERA', '那他們是在等人出價。'],
        ['CH2_B007', O, '說個題外話，照片上那艘船的第三支煙囪是裝飾用的，羅許先生覺得兩支不夠氣派。'],
        ['CH2_B008', O, '處長晚安，柯倫小姐也晚安。'],
        ['CH2_B009', 'RAINER', '奧斯卡，昨晚那個船徽你認得嗎？'],
        ['CH2_B009a', O, '認得，那是子午線號，羅許家的船。'],
        ['CH2_B009b', 'VERA', '這位是卡西米爾・羅許，你認識他嗎？'],
        ['CH2_B010', O, '認識，我以前在安布拉飯店當禮賓，每天早上都要送報紙到他房間，送了 11 年。'],
        ['CH2_B010a', O, '昨晚那個船徽我也認得，子午線號就是他的船。'],
        ['CH2_B011', 'VERA', '他現在還要人送早報嗎？'],
        ['CH2_B012', O, '現在我不清楚，不過以前送上樓之前還得先幫他把報紙燙平。'],
        ['CH2_B012a', O, '他看早報有個規矩，報紙要先燙平，不能有摺痕。'],
        ['CH2_B015a', O, '我以前在安布拉飯店當禮賓，替羅許先生送了 11 年的早報。'],
        ['CH2_B016', 'VERA', '奧斯卡，羅許星期天晚上要在船上招待誰？'],
        ['CH2_B018', O, '安布拉飯店有一位老客人，他 15 年來每次都搭星期天下午的飛機過來。'],
        ['CH2_B024', 'VERA', '房號這一欄是空的。'],
        ['CH2_B024a', O, '他這次連房間都沒訂。'],
        ['CH2_B024b', 'VERA', '車子從機場直接開去九號碼頭。'],
        ['CH2_B030', 'VERA', '這三位客人都是羅許的朋友嗎？'],
        ['CH2_B030a', O, '據我所知他們互相不認識，不過這三位客人都不賭博。'],
        ['CH2_B031', O, '北岸酒店那一位，連慈善賓果都不肯玩。'],
        ['CH2_B033', 'RAINER', '把這三張帶到情報牆上，我們看看星期天碼頭上有什麼。'],
        ['CH2_B036', O, '星期天晚上九點有船長晚宴，要有邀請卡才能進去。'],
        ['CH2_B039', 'VERA', '「本週日於私人場合說明。」'],
        ['CH2_B039a', 'VERA', '你能弄到邀請卡嗎？'],
        ['CH2_B039b', O, '應該可以。'],
        ['CH2_B039c', 'RAINER', '要花多少錢？'],
        ['CH2_B039d', O, '這就要看我今晚的手氣。'],
        ['CH2_B039e', O, '船上有一間藍廳，在大賭廳贏夠了錢才進得去，我得先贏到那裡，跟能帶我進晚宴的人坐同一桌。'],
        ['CH2_B040', O, '我今晚 9 點 10 分登船。'],
        ['CH2_B044', 'MILO', '船的照片下面我有寫它停在哪個碼頭。'],
      ]
      for (const [id, sp, zh] of want) {
        const l = byId.get(id)
        must(l, `劇本裡沒有 ${id}`)
        same(l.zh, zh, `${id} 台詞`)
        same(l.speaker, sp, `${id} 說話者`)
        // 電話另一端的人一律標成電話（字幕顯示「奧斯卡・電話」），在場的人不標
        same(!!l.radio, sp === O, `${id} radio`)
        same(l.en_draft ?? '', '', `${id} 英文留白`)
      }
      // 咖啡館的時間依 CH1 兩條路不同（22:14／22:18），CH2 一律不寫時刻
      const c1 = byId.get('CH2_001')
      must(c1 && !/22[:：]1[48]/.test(c1.zh) && c1.zh.startsWith('昨晚'), 'CH2_001 不寫咖啡館的時刻')
      const used = new Set(allDeskLineIds())
      must(!used.has('CH2_B006'), '舊的 B006 旁白不再使用')
      // 定稿停播 B030b：B030a 直接接 B031，句子留在劇本檔
      must(!used.has('CH2_B030b'), 'B030b 停播，不在桌面任何序列裡')
      must(byId.has('CH2_B030b'), 'B030b 停播但句子要留在劇本檔')
      same<string[]>([...DESK_LINES.others], ['CH2_B030', 'CH2_B030a', 'CH2_B031'], 'B030a 直接接 B031')
      must(!DESK_LINES.opening.includes('CH2_B005' as never), 'B005 只在尚未接通時播')
      must(DESK_LINES.twoMore[DESK_LINES.twoMore.length - 1] === 'CH2_B029', '「還有兩張」在遞紙之前說')
      same(ASK_LABEL.know, '「三家飯店，誰知道另外兩家的安排？」', '不再重複問「彼此認識嗎」')
      return `${want.length} 句`
    },
  },
  {
    name: 'ch2 desk 3.0-E：舊存檔相容（讀過≠看懂；問過≠聽完）',
    run: () => {
      // 3.0-D 的舊檔：沒有 solved／said
      const n1 = sanitizeDesk({ beat: 'note1', fields: ['dest'] })!
      same(n1.solved, true, '舊檔點過送往＝已看懂')
      must(n1.said.includes('handoff') && !n1.said.includes('twoMore'), 'note1 之前的話算聽過，之後的不算')
      const n2 = sanitizeDesk({ beat: 'note1', fields: ['time'] })!
      same(n2.solved, false, '只讀過時間不算看懂')
      const w = sanitizeDesk({ beat: 'wall', pinned: true, linked: true, asked: ['supper'] })!
      must(!w.said.includes('supper'), '牆上選過晚宴但還在牆上：答案要重講')
      same(w.asked, ['supper'], '問過的題目保留')
      const d = sanitizeDesk({ beat: 'done', pinned: true, linked: true, asked: ['supper'] })!
      must(d.said.includes('supper') && d.said.includes('invite'), '已回座位：牆上的話都算聽過')
      // 新檔：said 照存
      const k = sanitizeDesk({ ...initialDesk(), beat: 'call', said: ['opening', 'greet', 'ship', 'zz'] })!
      same(k.said, ['opening', 'greet', 'ship'], '只留已知的話')
      same(k.solved, false, '新檔沒看懂就是沒看懂')
    },
  },
  {
    name: 'ch2 desk 3.0-E：情報牆連線熱區（地名中心、船照、長堤下緣）',
    run: () => {
      // 4 節實測失敗的三個點都要連得上；長堤以前只到 y 400
      same(mapRegion({ x: 924, y: 408.5 }), 'jetty', '「九號碼頭」地名中心')
      same(mapRegion({ x: 894, y: 371 }), 'jetty', '長堤')
      same(mapRegion({ x: 900, y: 420 }), 'jetty', '長堤下緣')
      same(mapRegion({ x: 1090, y: 200 }), 'ship', '船照中心')
      same(mapRegion({ x: 1100, y: 262 }), 'ship', '船照題字')
      // 抄件是放大回看，不是地圖
      const n = BOARD.notes[0]
      must(n.x <= 132 && 132 <= n.x + n.w && n.y <= 475 && 475 <= n.y + n.h, '(132,475) 落在第一張抄件上')
    },
  },
  {
    name: 'ch2 desk 3.0-E.1：跨章連戲（晚宴九點、邀請卡不只靠贏）、K005 免「又」、價目表讀過',
    run: (ctx) => {
      const byId = new Map(ctx.ch2Script.lines.map((l) => [l.id, l]))
      const zh = (id: string) => byId.get(id)?.zh ?? ''
      // 熟客平日六點半吃飯（B019）；船長晚宴是星期天晚上九點（CH3 洗手間那張邀請卡、DOC-13、CH6 Act6B）
      must(zh('CH2_B019').includes('六點半'), 'B019 保留熟客的六點半')
      same(zh('CH2_B036'), '星期天晚上九點有船長晚宴，要有邀請卡才能進去。', 'B036 晚宴時間')
      must(zh('CH2_B036').includes('星期天晚上九點') && zh('CH2_B036').includes('邀請卡'), 'B036 仍是星期天晚上九點、要邀請卡')
      must(!zh('CH2_B036').includes('六點半'), 'B036 不再用六點半')
      // CH3_058 他想輸給買家：贏牌不是唯一取卡資格
      must(!zh('CH2_B039e').includes('只發給'), 'B039e 不寫成只發給贏家')
      same(zh('CH2_071'), '奧斯卡 21 點 10 分登船，先進藍廳，再想辦法拿到星期天船長晚宴的邀請卡。', 'CH2_071 任務')
      must(zh('CH2_071').includes('藍廳') && zh('CH2_071').includes('邀請卡'), 'CH2_071 仍是進藍廳拿邀請卡')
      must(zh('CH2_B039e').includes('藍廳') && zh('CH2_B039e').includes('同一桌'), 'B039e 仍是藍廳、同一桌')
      same(zh('CH2_B039d'), '這就要看我今晚的手氣。', 'B039d 手氣保留')
      // 沒聽過 B013 蒸氣聲的路線：K005a 與 K005 只差一個「又」
      same(zh('CH2_K005a'), zh('CH2_K005').replace('又', ''), 'K005a')
      must(zh('CH2_K005').includes('又') && !zh('CH2_K005a').includes('又'), 'K005 有「又」、K005a 沒有')
      same<string[]>(BEATS.hotelDry.slice(0, -1), BEATS.hotel.slice(0, -1), 'hotelDry 只換最後一句')
      same(BEATS.hotelDry[BEATS.hotelDry.length - 1], 'CH2_K005a', 'hotelDry 收在 K005a')
      for (const id of BEATS.hotelDry) must(byId.get(id), `劇本裡沒有 ${id}`)
      // 快線：問星期天之前先問出船東，後面不用補 B010a
      same(DESK_LINES.ship, ['CH2_B009', 'CH2_B009a'], '船東兩句')
      // 價目表拿近讀過：新檔 false；舊檔已聽過邀請卡或已回座位才算讀過
      same(initialDesk().priceRead, false, '新檔沒讀過價目表')
      same(sanitizeDesk({ beat: 'wall', pinned: true, linked: true, asked: ['supper'], said: ['supper'] })!.priceRead, false, '剛聽完晚宴：還沒拿近價目表')
      same(sanitizeDesk({ beat: 'wall', pinned: true, linked: true, said: ['supper', 'invite'] })!.priceRead, true, '已聽完邀請卡＝讀過')
      same(sanitizeDesk({ beat: 'done', pinned: true, linked: true })!.priceRead, true, '3.0-D 已回座位的舊檔')
      same(sanitizeDesk({ ...initialDesk(), beat: 'wall', priceRead: true })!.priceRead, true, '新檔照存')
      // 答到一半重整：車錢沒記成問過（asked 由流程在答完才寫，這裡只驗讀檔不會自己補）
      same(sanitizeDesk({ beat: 'wall', pinned: true, linked: true, asked: [] })!.asked, [], '沒答完的旁問不會變成問過')
    },
  },
]
