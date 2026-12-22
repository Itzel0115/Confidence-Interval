/* 剛用滑鼠點過的那顆按鈕會留著焦點。那不是玩家要再按它一次，有台詞在等的時候 Space 仍然推進對話；
   用 Tab 或方向鍵走到的按鈕不算，Space 照舊按下去。 */
let last: Element | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (last = (e.target as Element | null)?.closest?.('button') ?? null), true)
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) last = null
    },
    true,
  )
}
export const clickedByMouse = (el: Element | null): boolean => !!el && el.tagName === 'BUTTON' && el === last
