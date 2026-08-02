const { LitElement, html, css } = require('lit')
const invsprite = require('../../invsprite.json')
const gameAudio = require('../../audio')

class InventoryScreen extends LitElement {
  static get styles () {
    return css`
      :host { display: none; position: fixed; inset: 0; z-index: 100; font-family: minecraft, mojangles, monospace; }
      .shade { position: absolute; inset: 0; background: rgba(0, 0, 0, .55); }
      .panel { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) scale(var(--guiScale)); transform-origin: center; width: 190px; max-height: 150px; padding: 8px; overflow-y: auto; color: #3f3f3f; background: #c6c6c6; border: 2px solid; border-color: #fff #555 #555 #fff; box-shadow: 0 0 0 2px #000; }
      header { display: flex; align-items: center; justify-content: space-between; height: 14px; font-size: 9px; }
      .hint { color: #555; font-size: 6px; }
      .grid { display: grid; grid-template-columns: repeat(9, 18px); gap: 2px; justify-content: center; padding-top: 5px; }
      .slot { position: relative; width: 18px; height: 18px; padding: 0; border: 1px solid; border-color: #373737 #fff #fff #373737; background: #8b8b8b; cursor: pointer; }
      .slot:hover, .slot:focus-visible { background: #b8b8b8; outline: 1px solid #fff; }
      .icon { position: absolute; left: 1px; top: 1px; width: 32px; height: 32px; transform: scale(.5); transform-origin: top left; background: url('invsprite.png'); background-size: 1024px auto; image-rendering: pixelated; }
      .count { position: absolute; right: 1px; bottom: 0; color: white; font-size: 8px; line-height: 8px; text-shadow: 1px 1px #222; }
      .selected { position: absolute; left: 5px; bottom: 5px; max-width: 180px; padding: 3px 5px; color: white; font-size: 8px; background: rgba(16, 0, 16, .94); border: 1px solid #2a0a35; pointer-events: none; }
      .cursor { position: fixed; width: 18px; height: 18px; pointer-events: none; z-index: 2; }
      .empty { color: #555; font-size: 8px; padding: 8px; text-align: center; }
    `
  }

  static get properties () {
    return { windowData: { type: Object }, hovered: { type: Object }, cursorX: { type: Number }, cursorY: { type: Number } }
  }

  constructor () {
    super()
    this.windowData = null
    this.hovered = null
    this.isOpen = false
    this.cursorX = 0
    this.cursorY = 0
  }

  init (bot, renderer) {
    this.bot = bot
    this.renderer = renderer
    bot.inventory.on('updateSlot', () => this.isOpen && this.requestUpdate())
    bot.on('windowOpen', window => this.open(window))
    bot.on('windowClose', () => this.close(false))
    document.addEventListener('mousemove', event => {
      if (!this.isOpen) return
      this.cursorX = event.clientX
      this.cursorY = event.clientY
    })
  }

  open (windowData = this.bot.inventory) {
    this.windowData = windowData
    this.isOpen = true
    this.style.display = 'block'
    this.getRootNode().host.style.zIndex = '20'
    this.bot.clearControlStates()
    document.exitPointerLock()
    gameAudio.ui('inventory')
    this.requestUpdate()
  }

  close (notifyServer = true) {
    if (!this.isOpen) return
    if (notifyServer && this.bot.currentWindow) this.bot.closeWindow(this.bot.currentWindow)
    this.isOpen = false
    this.style.display = 'none'
    this.getRootNode().host.style.zIndex = '-2'
    this.hovered = null
    gameAudio.ui('close')
    if (this.renderer) this.renderer.domElement.requestPointerLock()
  }

  toggle () {
    if (this.isOpen) this.close()
    else this.open(this.bot.inventory)
  }

  async clickSlot (event, slot) {
    event.preventDefault()
    event.stopPropagation()
    const button = event.button === 2 ? 1 : 0
    const mode = event.shiftKey ? 1 : 0
    try {
      await this.bot.clickWindow(slot, button, mode)
      gameAudio.ui('pickup')
      this.requestUpdate()
    } catch (error) {
      console.warn('Inventory click failed', error)
    }
  }

  itemIcon (item) {
    return invsprite[item?.name] || invsprite.air
  }

  renderItem (item) {
    if (!item) return ''
    const sprite = this.itemIcon(item)
    return html`<span class="icon" style="background-position: -${sprite.x}px -${sprite.y}px"></span><span class="count">${item.count > 1 ? item.count : ''}</span>`
  }

  render () {
    const windowData = this.windowData
    const slots = windowData?.slots || []
    const title = typeof windowData?.title === 'string' ? windowData.title : (windowData === this.bot?.inventory ? 'Inventory' : 'Container')
    const selected = windowData?.selectedItem
    return html`
      <div class="shade" @click=${() => this.close()}></div>
      <section class="panel" @contextmenu=${event => event.preventDefault()}>
        <header><span>${title || 'Inventory'}</span><span class="hint">E / Esc to close · Shift-click to move</span></header>
        ${slots.length
? html`<div class="grid">${slots.map((item, slot) => html`
          <button class="slot" title=${item?.displayName || ''} @mouseenter=${() => { this.hovered = item }} @mouseleave=${() => { this.hovered = null }} @mousedown=${event => this.clickSlot(event, slot)}>${this.renderItem(item)}</button>
        `)}</div>`
: html`<div class="empty">No slots available</div>`}
      </section>
      ${this.hovered ? html`<div class="selected">${this.hovered.displayName || this.hovered.name}${this.hovered.count > 1 ? ` × ${this.hovered.count}` : ''}</div>` : ''}
      ${selected ? html`<div class="cursor" style="left:${this.cursorX + 3}px;top:${this.cursorY + 3}px">${this.renderItem(selected)}</div>` : ''}
    `
  }
}

window.customElements.define('pmui-inventory', InventoryScreen)
