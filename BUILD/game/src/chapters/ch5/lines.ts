/* CH5 程式內補充台詞（劇本 ch5_script.json 之外的旗標變體與補救句）。
   第一批修正（Batch 1.1）：會配音的台詞一律不嵌每局不同的數字或卡名；數字放在畫面面板與芬克的筆錄欄。
   原本用 {token} 併進同一句的分支（藍廳簡報、電話裡的藍廳、芬克的結論）改成各自獨立的台詞 id，由工作站依本局結果挑一句說。
   藍廳的四種強弱只決定芬克怎麼追問：值得調錄影／先不下結論／這份紀錄看不出異常／少贏，看不出有人幫他。沒有一句說偏袒，也沒有一句說公平。
   存檔裡沒有那晚的逐手紀錄時（demo-fallback），從序幕第一句起就走 DEMO 那一組，之後所有提到藍廳結論的句子都不說。
   本檔的新台詞都是佔位稿，待創意總監審稿；角色不唸統計方法名稱。 */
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
  L('CH5_X02_GV7OFF', 'B02_SHORTCUT', 'gv7_off', 'MILO', '最後一頁是她自己做的測試，拿掉一欄重新算，七個開關都能撥！', 'Flip the GV-7 switch on the left first. Just that one.'),
  L('CH5_X06_AUTO', 'B06_HASH', 'auto', 'MILO', '我來拼，姓 LIND、名 OSCAR，最後是他的生日，中間用直線隔開。', 'Let me spell it by the rule: LIND, bar, OSCAR, bar, 1972-06-02.'),

  /* ---- 通訊鍵：什麼時候告訴奧斯卡，由玩家決定 */
  L('CH5_X27_KEY', 'B06_HASH', 'comm_key', 'MILO', '艾達，要現在打給奧斯卡嗎？', 'The comm key is by your hand. When he hears it is your call.'),
  L('CH5_T01', 'TELL', 'main', 'VERA', '奧斯卡，你手上的事先放一下，有件事我現在就要告訴你。', 'Oscar, put down whatever you are holding. I need to tell you something now.', true),
  L('CH5_T02', 'TELL', 'main', 'VERA', '今晚的晚宴上，紅隼要當著買家點一個真的情報員出來，海爾的示範名單上有你，紅隼給你的分數是 0.978。', 'Tomorrow at the dinner Kestrel picks out a real field officer in front of the buyers. First on the demo list is you. Score 0.978.', true),
  L('CH5_T03', 'TELL', 'main', 'OSCAR', '0.978？我在安布拉飯店做了 14 年，KPI 從來沒拿過這麼高。', 'Point nine seven eight. Fourteen years at the Ambra and I never had a review that good.', true),
  L('CH5_T04_EARLY', 'TELL', 'early', 'OSCAR', '那街上我自己盯著，有什麼動靜我先告訴妳。', 'Then I will keep my own eye on the street. If anything moves, you hear it from me first.', true),
  L('CH5_T04_MID', 'TELL', 'mid', 'OSCAR', '所以樓下那位不是來抓我的，他是怕我今晚到不了晚宴。', 'So the gentleman downstairs is not here to take me. He is here to make sure I arrive on time. No wonder he feeds that machine so calmly.', true),
  L('CH5_T05_FREE', 'B15_CAR', 'tell_early', 'OSCAR', '我一直盯著他，剛才他點菸，用的是港區那種老牌的木盒火柴，車頭對著前門，後巷那邊沒人在看。', 'I have been watching. A flame just now: old harbour box matches. The car faces the laundry door. Nobody is covering the back lane.', true),
  L('CH5_034_STAY_TOLD', 'B15_CAR', 'stay_told', 'OSCAR', '我照常下樓拿衣服，他坐在我左邊，中間隔著一台烘乾機，只顧著投硬幣。原來示範品還附一位看門的。', 'I went down for my laundry as usual. He sat to my left, one dryer between us. He never looked at me, only fed the coin slot. So the exhibit comes with its own doorman.', true),
  L('CH5_064_TOLD', 'B14_CALL', 'retired_round2', 'VERA', '示範名單的事你已經知道了。樓下那位，是羅許派來保你準時赴宴的。', 'You already know about the demo list. The man downstairs is Roche making sure you reach the dinner.', true),

  /* ---- 存檔裡沒有那晚的逐手紀錄：序幕第一句就講清楚（取代奧斯卡的 CH5_003） */
  L('CH5_X01_DEMO', 'OPENING', 'demo', 'MILO', '藍廳那晚的十二手紀錄不在檔案裡，我先放一局訓練牌局，讓妳把算法走一遍。', 'One thing first: the hand-by-hand record from the Blue Room is not on file. Wherever tonight needs a table, I am loading a training game. It is not the one he played.'),

  /* ---- 藍廳：芬克先問，玩家打開自己的紀錄 */
  L('CH5_036B', 'B07_BLUE_ROOM', 'main', 'FINK', '拇指這種事，別人一句「妳看錯了」就推翻了。如果她照規矩發牌，那晚他大概會贏幾手？', 'Miss Coren, I have noted the thumb. Answer me something else first: had she dealt straight, how many hands would you have won that night?'),
  L('CH5_X07_KEPT_MILO', 'B07_BLUE_ROOM', 'retired_round2', 'MILO', '妳那晚按住沒放的那幾手，我標在最上面了。', 'The hands you held on to that night, I have marked at the top.'),
  L('CH5_X07_KEPT_VERA', 'B07_BLUE_ROOM', 'kept', 'VERA', '那晚只覺得這幾手不對勁，現在可以拿去跟其他幾手比了。', 'It only felt wrong then. I could not say where. Now I check them against the rest.'),
  L('CH5_X07_NOKEPT_MILO', 'B07_BLUE_ROOM', 'retired_round2', 'MILO', '妳那晚一手都沒特別留。十二手我照順序排。', 'You did not hold on to any hand that night. I have laid out all twelve in order.'),
  L('CH5_X07_NOKEPT_VERA', 'B07_BLUE_ROOM', 'no_kept', 'VERA', '那晚沒有哪一手特別怪，要怪，也是十二手加起來才看得出來。', 'No single hand looked strange that night. If anything is strange, it is the whole night added up.'),
  L('CH5_X07_DEMO', 'B07_BLUE_ROOM', 'retired_round2', 'MILO', '再說一次：那晚的逐手紀錄不在檔案裡。螢幕上這十二手是訓練牌局，不是他打的那一場。', 'Once more: the hand-by-hand record from that night is not on file. These twelve hands are a training game, not the one he played.'),
  L('CH5_X07_DEMO_VERA', 'B07_BLUE_ROOM', 'demo', 'VERA', '那就先拿訓練牌局練習，算出來的數字，我不拿來回答那晚的事。', 'Then I will walk the method through on the training game. It is practice. I will not answer for that night with it.'),
  L('CH5_X07_DEMO_FINK', 'B07_BLUE_ROOM', 'demo', 'FINK', '那我的問題先留著，等找到那晚的紀錄再問妳。', 'Practice is fine. My question stays blank until the record from that night turns up.'),
  L('CH5_X08_DEMO_VERA', 'B07_BLUE_ROOM', 'retired_round2', 'VERA', '算法走通了。螢幕上是訓練牌局的數字，跟那晚無關。', 'The method works. The numbers on the screen belong to the training game, not to that night.'),
  L('CH5_X08_DEMO_FINK', 'B07_BLUE_ROOM', 'demo', 'FINK', '算法妳是會了，藍廳那晚的事，我只能先寫沒有紀錄。', 'For the Blue Room I am writing "no record, no finding". That card stays off the desk tonight.'),

  /* 芬克看完螢幕上的數字後的回覆：四種強弱 × 玩家的說法。數字在畫面與筆錄欄，不進台詞。
     強＝值得調錄影（玩家說還看不出來時照記，不改寫成偏袒）；弱＝先不下結論；貼近參考值＝這份紀錄看不出異常；少贏＝少贏，看不出有人幫他。 */
  L('CH5_X08_STRONG_RIGGED', 'B07_BLUE_ROOM', 'strong_rigged', 'FINK', '差這麼多，我不會當沒看見。可是十二手只說得出他贏太多，說不出她是故意的。', 'A gap that size I will not ignore. But "she was helping him win" I am not writing. Twelve hands do not get me there. The record says "worth pulling the tape".'),
  L('CH5_X08_STRONG_UNSURE', 'B07_BLUE_ROOM', 'strong_unsure', 'FINK', '妳說還看不出來，我照妳的話記。可是差距這麼大，我自己那一行要寫重一點。', 'You say you cannot tell yet, and I am writing it as you said it. The gap is there, so the record gets one more line: "worth pulling the tape".'),
  L('CH5_X08_STRONG_FAIR', 'B07_BLUE_ROOM', 'strong_fair', 'FINK', '妳說看不出她偏袒誰，我照記。可是差這麼多還說沒事，這句話我不會替妳背書。', 'You say you see no favour. With a gap this wide I am not writing that. I am not writing "favoured" either. The record says "worth pulling the tape".'),
  L('CH5_X08_STRONG_ASK', 'B07_BLUE_ROOM', 'strong', 'FINK', '努兒那隻右手，我要請人把那晚的錄影一格一格看完。', 'Who was dealing that night? I want to see her hands.'),
  L('CH5_X08_WEAK_UNSURE', 'B07_BLUE_ROOM', 'weak_unsure', 'FINK', '他多贏的那幾手，手氣好也做得到，妳不急著下結論是對的。', 'The extra hands are within what luck does on its own. "No finding yet." I will write exactly that. It is worth more than a forced accusation.'),
  L('CH5_X08_WEAK_RIGGED', 'B07_BLUE_ROOM', 'weak_rigged', 'FINK', '他多贏的那幾手，手氣好也做得到。妳要我憑這幾手寫她在幫他？', 'The extra hands are within what luck does on its own. You want me to write that she helped him on that? The record says "no finding yet".'),
  L('CH5_X08_WEAK_FAIR', 'B07_BLUE_ROOM', 'weak_fair', 'FINK', '他是多贏了幾手，只是沒多到能說什麼。看不出偏袒是另一回事，那一句我不寫。', 'He did win more, just not enough to say anything. "No favour" is a different finding, and I am not writing it. The record says "no finding yet".'),
  L('CH5_X08_NONE_FAIR', 'B07_BLUE_ROOM', 'none_fair', 'FINK', '他實際贏的跟照規矩該贏的差不多，這十二手沒告訴我什麼。拇指的事我另外記。', 'What he won sits close to the reference. I am writing "nothing unusual in this record". These twelve hands tell me nothing, and I will not speak for them beyond that. The thumb I note separately.'),
  L('CH5_X08_NONE_UNSURE', 'B07_BLUE_ROOM', 'none_unsure', 'FINK', '我也看不出來，他贏的跟照規矩該贏的差不多。拇指的事我另外記。', 'You say you cannot tell, and I agree. The record says "nothing unusual in this record". The thumb I note separately.'),
  L('CH5_X08_NONE_RIGGED', 'B07_BLUE_ROOM', 'none_rigged', 'FINK', '他實際贏的跟照規矩該贏的差不多。妳說她在幫他，這十二手幫不了妳。', 'What he won sits close to the reference. Miss Coren, the numbers are not on your side. The record says "nothing unusual in this record".'),
  L('CH5_X08_REVERSE_FAIR', 'B07_BLUE_ROOM', 'reverse_fair', 'FINK', '他贏得比照規矩該贏的還少，看不出有人幫他，這點我同意。', 'He won fewer than the reference. No sign she was helping him. On that I agree. The record says "behind, no sign of help".'),
  L('CH5_X08_REVERSE_UNSURE', 'B07_BLUE_ROOM', 'reverse_unsure', 'FINK', '他贏得比照規矩該贏的還少。妳說還看不出來，我照妳的話記。', 'He won fewer than the reference. You say you cannot tell, and I am noting it. The record says "behind, no sign of help".'),
  L('CH5_X08_REVERSE_RIGGED', 'B07_BLUE_ROOM', 'reverse_rigged', 'FINK', '他贏得比照規矩該贏的還少，妳還說她在幫他贏？那她幫得真差。', 'He won fewer than the reference. You say she was helping him win? This record cannot carry that. It says "behind, no sign of help".'),
  L('CH5_X08_OSCAR_STRONG', 'B07_BLUE_ROOM', 'strong', 'OSCAR', '努兒的手我也記得，尤其是那根拇指。', 'Noor. I remember her hands. The thumb most of all.', true),
  L('CH5_X08_OSCAR_WEAK', 'B07_BLUE_ROOM', 'weak', 'OSCAR', '換句話說，我可能只是手氣好，這種話我很少聽到。', 'In other words I may simply have been lucky. I am not used to hearing that.', true),
  L('CH5_X08_OSCAR_NONE', 'B07_BLUE_ROOM', 'none', 'OSCAR', '所以那十二手幫不了我的拇指理論，可惜，我還以為自己很重要。', 'So these twelve hands do nothing for my thumb theory. A pity. I had thought I mattered.', true),
  L('CH5_X08_OSCAR_REVERSE', 'B07_BLUE_ROOM', 'reverse', 'OSCAR', '原來我那晚贏得比該贏的還少，這是第一次有人拿數字安慰我。', 'So I won fewer than I was owed that night. That is the first time anyone has consoled me with arithmetic.', true),

  /* ---- 芬克的天平：四點的會只放得下兩張。每張卡的分量是審查假設；兩張來源不同也只是「當作可以相乘」 */
  L('CH5_X09_EV4_MILO', 'B09_FINK', 'ev4', 'MILO', '他在主賭廳沒贏到兩萬，船東照樣請他上晚宴，這張我也放進盤子了！', 'One more card: he never reached twenty thousand, and the invitation came anyway. It is on the tray too.'),
  L('CH5_X09_SLOTS', 'B09_FINK', 'slots', 'FINK', '賴納桌上只放得下兩張，妳挑哪兩張，放定之前隨妳換。照審查的規矩，算出來低於一成，我就不把他當對面的人。', 'At four, Rainer has room on his desk for two cards. Which two are you bringing? Swap all you like until they are down.'),
  L('CH5_X09_BLUE_STRONG', 'B09_FINK', 'retired_round2', 'FINK', '藍廳這張寫的是「值得調錄影」。它的分量，是我假設錄影會證實才給的。妳照這個假設算。', 'The Blue Room card says "worth pulling the tape". Its weight is what I would give it if the tape bore it out. Work with that assumption.'),
  L('CH5_X09_BLUE_WEAK', 'B09_FINK', 'retired_round2', 'FINK', '藍廳這張寫的是「先不下結論」。照我的假設，它只算一點點。', 'The Blue Room card says "no finding yet". On my assumption it counts for very little.'),
  L('CH5_X09_BLUE_NONE', 'B09_FINK', 'retired_round2', 'FINK', '藍廳這張，筆錄上沒有東西可以替它加重。照我的假設，放上去天平不會動。', 'The Blue Room card has nothing in the record to add weight to it. On my assumption, the scale does not move.'),
  L('CH5_041B', 'B09_FINK', 'flip', 'FINK', '剩下這張，妳打算怎麼辦？', 'And the one that is left?'),
  L('CH5_X09_INDEP', 'B09_FINK', 'indep', 'FINK', '一張是羅許那邊的安排，一張是海爾自己改的名單，兩張我就當作可以相乘。可是這只是假設，所以少掉一張的數字我也要看。', 'One comes from Roche\'s arrangement, one from the list Sabine altered. I will treat them as fit to multiply. That is my assumption, not a guarantee. I still want the single-card number.'),
  L('CH5_X09_SWAP_FINK', 'B09_FINK', 'swap', 'FINK', '換吧，離開會還有一點時間。', 'Go ahead and swap. The meeting has not started.'),
  L('CH5_X09_SWAP_OK', 'B09_FINK', 'swap_ok', 'FINK', '這張不是羅許那邊的，兩張我就當作可以相乘。可是這只是假設，所以少掉一張的數字我也要看。', 'This one is not Roche\'s hand. I will treat it as fit to multiply with the other. That is an assumption. I still want the single-card number.'),
  L('CH5_X09_SWAP_SAME', 'B09_FINK', 'swap_same', 'FINK', '這張也是羅許那邊的，我再翻一次。', 'Still the same hand. I turn one over again.'),
  L('CH5_X09_REFUSE_FINK', 'B09_FINK', 'refuse', 'FINK', '妳說是兩件事，我說是同一夥人做的。這點我們談不攏，所以我照最壞的算，重的那張拿掉。', 'If you will not answer, we agree to disagree. That does not go in my record.'),
  L('CH5_X09_REFUSE_RAINER', 'B09_FINK', 'retired_round2', 'RAINER', '別吵。把重的那張拿掉再算一次，我要看最壞的數字。', 'Enough. Drop the heavier card and run it again. I want the worst number.'),
  L('CH5_043_LOW', 'B09_FINK', 'verdict_low', 'FINK', '低於一成，照今晚這組假設，我不把他當對面的人。', 'That number is low enough. On tonight\'s assumptions, I accept it.'),
  L('CH5_043_MID', 'B09_FINK', 'verdict_mid', 'FINK', '沒有低於一成。這件事我記下來，先不結案。', 'That number is not low. I will note it. I am not signing it off.'),
  L('CH5_043_HIGH', 'B09_FINK', 'verdict_high', 'FINK', '比一成高出一大截，他替對面做事這個問號，我不劃掉。', 'That number is too high. I am not crossing out that question mark.'),

  /* ---- 四點的會與 04:25 的電話：藍廳的那一句（有玩家自己的紀錄才說；四種強弱各一句，都不下偏袒或公平的結論） */
  L('CH5_X51_STRONG', 'B11_MEETING', 'retired_round2', 'VERA', '藍廳那十二手值得調錄影。荷官的事，還沒有結論。', 'The twelve hands in the Blue Room are worth pulling the tape for. On the dealer there is no finding yet.'),
  L('CH5_X51_WEAK', 'B11_MEETING', 'retired_round2', 'VERA', '藍廳他多贏了幾手，先不下結論。', 'He won a few extra hands in the Blue Room. No finding yet.'),
  L('CH5_X51_NONE', 'B11_MEETING', 'retired_round2', 'VERA', '藍廳那十二手，紀錄上看不出異常。', 'The twelve hands in the Blue Room show nothing unusual on the record.'),
  L('CH5_X51_REVERSE', 'B11_MEETING', 'retired_round2', 'VERA', '藍廳他贏得比參考值少，看不出有人幫他。', 'In the Blue Room he won fewer than the reference. No sign anyone was helping him.'),
  L('CH5_X64_STRONG', 'B14_CALL', 'blue_strong', 'VERA', '藍廳那十二手，芬克寫的是值得調錄影，她想把努兒的手看清楚。', 'On the twelve hands in the Blue Room, Fink wrote "worth pulling the tape". She wants to see Noor\'s hands.', true),
  L('CH5_X64_WEAK', 'B14_CALL', 'blue_weak', 'VERA', '藍廳你多贏的那幾手，芬克說手氣好也做得到，先不下結論。', 'The extra hands you won in the Blue Room: Fink is making no finding yet.', true),
  L('CH5_X64_NONE', 'B14_CALL', 'blue_none', 'VERA', '藍廳那十二手，紀錄上看不出異常，拇指的事芬克另外記了。', 'The twelve hands in the Blue Room show nothing unusual on the record. Fink noted the thumb separately.', true),
  L('CH5_X64_REVERSE', 'B14_CALL', 'blue_reverse', 'VERA', '藍廳那十二手，你贏得比照規矩該贏的還少，看不出有人幫你。', 'In those twelve hands you won fewer than the reference. No sign anyone was helping you.', true),
  /* 奧斯卡問「芬克有沒有問我是不是對面的人」：依芬克的結論三選一，接在 CH5_066 前面 */
  L('CH5_X66_LOW', 'B14_CALL', 'verdict_low', 'VERA', '有，內部審查的芬克來過。她算出來比她定的標準還低，不把你當對面的人。', 'She did. She ran it, the number was low enough, and she accepted it.', true),
  L('CH5_X66_MID', 'B14_CALL', 'verdict_mid', 'VERA', '有，內部審查的芬克來過。她算出來沒有低到能結案，先記下來了。', 'She did. She ran it, wrote it down, and did not sign it off.', true),
  L('CH5_X66_HIGH', 'B14_CALL', 'verdict_high', 'VERA', '有，內部審查的芬克來過。她算完沒有把那個問號劃掉，我也沒辦法替她劃。', 'She did. She did not cross out the question mark, and I cannot do it for her.', true),

  L('CH5_X15_HUNT', 'B15_CAR', 'hunt', 'MILO', '等一下，昨晚追他的車一路都沒停過，來抓人的不會停在對街一動也不動。', 'Wait. That car has not moved in forty minutes. Hunters do not wait like that.'),
  L('CH5_X15_ONE', 'B15_CAR', 'one_intel', 'MILO', '只看一條就判斷太早了，再多查一條吧，時間還來得及。', 'With one card it looks like a guard. There is time for one more.'),
]

/* ----------------------------------------------------------------- 併入劇本 */
/** 併入本章補充台詞。會配音的台詞不嵌每局不同的內容，所以這裡沒有填字；任何台詞還帶著 {token} 就當成錯誤丟出來。 */
export function mergeCh5Script(base: ScriptFile): ScriptFile {
  const lines = [...base.lines, ...CH5_EXTRA_LINES]
  const bad = lines.filter((l) => /\{[a-z_0-9]+\}/.test(l.zh + l.en_draft + (l.en_final ?? '')))
  if (bad.length) throw new Error(`CH5 台詞不得嵌每局不同的內容：${bad.map((l) => l.id).join(', ')}`)
  return { ...base, lines }
}
