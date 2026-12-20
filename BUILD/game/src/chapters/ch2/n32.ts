// SC2-12…15. Pure state. Persist after each successful event, including each subtitle acknowledgement.
const ids = {"news":[1],"tell":[3,4,5],"friend":[6,7],"others":[10],"shortFriend":[11],"cost":[14],"close":[15,16],"ask":[18,19],"charger":[20,21],"answer":[22,23],"case":[26],"origin":[29,30],"letter":[32],"after":[35],"book":[37],"stuck":[39],"repair":[40,41],"tax":[42],"green":[43],"receipt":[44],"tie":[45],"shoes":[46,47,48],"yes":[12,13],"slow":[36],"dispute":[2],"jelly":[24],"detail":[31],"directions":[38],"first":[25],"quote":[27],"notebook":[28],"start":[17],"no":[8,9],"concert":[33,34],"past":[49],"shoeRule":[50]} as const
export const topics32 = {
  tell: '你的朋友說錯了什麼嗎？', friend: '你們認識多久了？', others: '那另外兩家飯店呢？',
  cost: '你可以再打回去問他嗎？',
} as const
export type Topic32 = keyof typeof topics32
export type Place32 = 'slip'|'questions'|'room'|'phone'|'ward'|'memory'|'shut'|'stuck'|'lifted'|'open'|'key'|'shelf'|'chair'|'book'|'handoff'
export type Action32 = Topic32|'turnSlip'|'finish'|'milo'|'desk'|'dial408'|'speak'|'recall'|'story'|'short'|'pull'|'lift'|'repair'|'programme'|'takeKey'|'cage'|'green'|'blue'|'stay'|'shoeRule'|'sit'|'unfold'|'askShoes'|'offer'
export type Event32 = Action32 | {ack:string} | {page:number}
export interface State32 {
  at:Place32
  trail:Action32[]
  pending:string[]
  page:number // 1..2 ledger leaves, 3 fold. Local zoom never changes leaf.
}
function lines(...groups:(keyof typeof ids)[]):string[] {
  return groups.flatMap(g=>Array.from(ids[g] as readonly number[],i=>'CH2_N'+String(i).padStart(3,'0')))
}
export const init32=():State32=>({at:'slip',trail:[],pending:lines('news'),page:1})
export const did32=(s:State32,a:Action32)=>s.trail.includes(a)
export const keyHeld32=(s:State32)=>did32(s,'takeKey') // R2：籠門點了就開，鑰匙留在艾達手上，到 3.4
export const foldSeen32=(s:State32)=>did32(s,'unfold')
export const permit32=(s:State32):Action32[]=>{
  if(s.pending.length) return []
  const a:Action32[]=[]
  switch(s.at){
    case 'slip': a.push('turnSlip');break
    case 'questions':
      a.push('tell','friend','others','cost')
      if(did32(s,'cost')) a.push('finish')
      break
    case 'room': a.push('milo','desk');break
    case 'phone': a.push('dial408');break
    case 'ward': a.push('speak');break
    case 'memory': a.push('recall');break
    case 'shut': if(did32(s,'story')||did32(s,'short')) a.push('pull'); else a.push('story','short');break
    case 'stuck': a.push('lift');break
    case 'lifted': a.push('pull');break
    case 'open': a.push('repair','programme','takeKey');break
    case 'key': a.push('programme','cage');break
    case 'shelf': a.push('green','blue');break
    case 'chair': a.push('stay','shoeRule','sit');break
    case 'book':
      if(s.page===3) a.push('unfold')
      if(s.page===2) a.push('askShoes')
      a.push('offer');break
  }
  return a.filter(k=>!did32(s,k)||k==='pull')
}
export function step32(s:State32,e:Event32):State32{
  if(typeof e==='object'){
    if('ack' in e) return s.pending.length && s.pending[0]===e.ack ? {...s,pending:s.pending.slice(1)}:s
    return s.at==='book' && Number.isInteger(e.page) && e.page>=1 && e.page<=3 ? {...s,page:e.page}:s
  }
  if(!permit32(s).includes(e)) return s
  const go=(at:Place32,...g:(keyof typeof ids)[]):State32=>({...s,at,trail:[...s.trail,e],pending:lines(...g)})
  switch(e){
    case 'turnSlip':return go('questions','dispute')
    case 'tell':case 'others':return go(s.at,e)
    case 'friend':return did32(s,'cost')?go(s.at,'past','no'):go(s.at,'friend','no')
    case 'cost':return did32(s,'friend')?go(s.at,'yes','cost'):go(s.at,'yes','shortFriend','cost')
    case 'finish':return go('room','close')
    case 'milo':return go(s.at,'start','charger')
    case 'desk':return did32(s,'milo')?go('phone','ask'):go('phone','start','ask')
    case 'dial408':return go('ward','answer','jelly')
    case 'speak':return go('memory','first','case')
    case 'recall':return go('shut','quote','notebook','directions')
    case 'story':return go(s.at,'origin','detail','slow','letter')
    case 'short':return go(s.at,'origin','letter')
    case 'pull':
      if(s.at==='lifted') return go('open','concert','after')
      return go('stuck','stuck')
    case 'lift':return go('lifted')
    case 'repair':return go(s.at,'repair')
    case 'programme':return go(s.at)
    case 'takeKey':return go('key','book')
    case 'cage':return go('shelf','tax') // R2：拿到鑰匙後點籠門就開，不再對鎖孔、轉鑰匙
    case 'green':return go(s.at,'green','receipt')
    case 'blue':return go('chair')
    case 'stay':return go(s.at,'tie')
    case 'shoeRule':return go(s.at,'shoeRule')
    case 'sit':return go('book')
    case 'unfold':return go(s.at)
    case 'askShoes':return go(s.at,'shoes')
    case 'offer':return go('handoff')
  }
}
// R2 之前的存檔：丟掉 trail 裡的 turnKey；停在鎖孔前（at:'lock'）的當作「已拿鑰匙、籠門未開」
function legacy32(r:Partial<State32>):Partial<State32>{
  if(!Array.isArray(r.trail))return r
  let trail=(r.trail as unknown[]).filter(a=>a!=='turnKey') as Action32[]
  let at=r.at as string|undefined
  if(at==='lock'){
    if(trail.at(-1)==='cage')trail=trail.slice(0,-1)
    at='key'
  }
  return {...r,trail,at:at as Place32}
}
// Replay validates order and reconstructs pending from its exact suffix. Reject tampered input.
export function restore32(raw:unknown):State32|null{
  if(!raw || typeof raw!=='object')return null
  const r=legacy32(raw as Partial<State32>)
  if(!Array.isArray(r.trail)||r.trail.length>40||!Array.isArray(r.pending)||r.pending.length>12)return null
  let s=init32()
  for(const a of r.trail){
    if(typeof a!=='string')return null
    s={...s,pending:[],page:a==='unfold'?3:a==='askShoes'?2:s.page}
    const t=step32(s,a)
    if(t===s)return null
    s=t
  }
  if(r.at!==s.at || ![1,2,3].includes(r.page??0) || (s.at!=='book'&&s.at!=='handoff'&&r.page!==1))return null
  const skip=s.pending.length-r.pending.length
  if(skip<0||!s.pending.slice(skip).every((v,i)=>v===r.pending?.[i]))return null
  return {...s,pending:s.pending.slice(skip),page:r.page!}
}
export interface Count32 {n_true:number;n_false:number;said_true:number;said_false:number}
export function fold32(c:Count32){
  return [[c.said_true,c.n_true-c.said_true],[c.said_false,c.n_false-c.said_false]]
}
