const options = [
  ['orange', 'Orange', '#f15a24'],
  ['black', 'Black', '#343438'],
  ['purple', 'Purple', '#e6b8e0', '#8a5cc4'],
  ['black-green', 'Black-Green', '#1c1c1e', '#5ec9b0'],
  ['cool-gray', 'Cool Gray', '#cfc6b0'],
  ['white-blue', 'White-Blue', '#f4f4f2', '#4a72a8'],
]
const preference = 'fm1.finish'
export function finish() {
  try {
    return options.find(([key]) => key === localStorage.getItem(preference))?.[0] || 'orange'
  } catch {
    return 'orange'
  }
}
const swatch = ([, , a, b]) =>
  `<span class="ffSwatch" style="background:${b ? 'linear-gradient(133deg,' + a + ' 38%,' + b + ' 62%)' : a}"></span>`

export function selectFinish(root, { modal, close }) {
  const open = root.querySelector('#pFinish')
  function paint() {
    const option = options.find(([key]) => key === finish())
    root.querySelector('.fm1Face').dataset.color = option[0]
    open.innerHTML = swatch(option) + 'Color'
    open.title = 'Change case color · ' + option[1]
    open.setAttribute('aria-label', open.title)
  }
  paint()
  open.onclick = () => {
    modal(
      'FM-1 case color',
      `<div class="ffColors">${options.map((opt) => `<button data-finish="${opt[0]}" aria-pressed="${opt[0] === finish()}">${swatch(opt)}${opt[1]}</button>`).join('')}</div><p>This color stays in this browser and applies to Device and Library. It leaves the sound unchanged.</p>`,
    )
    document.querySelectorAll('#content [data-finish]').forEach(
      (b) =>
        (b.onclick = () => {
          localStorage.setItem(preference, b.dataset.finish)
          paint()
          close()
        }),
    )
  }
}
