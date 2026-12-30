import {rank,suits} from './table.js'

export const $=id=>document.getElementById(id)
export const fmt=value=>Number(value).toLocaleString('nl-NL')
export const delta=value=>(value>0?'+':'')+fmt(value)
export function el(tag,text='',cls='') {
    const node=document.createElement(tag)
    node.textContent=text
    if(cls) node.className=cls
    return node
}
export function button(text,style,fn) {
    const node=el('button',text,'btn '+style)
    node.type='button'
    node.onclick=fn
    return node
}
export function card(value) {
    const node=el('span','','card')
    if(value===null) {
        node.classList.add('back')
        node.append(el('i','✦'))
        node.setAttribute('aria-label','Gesloten kaart')
    } else {
        const suit=Math.floor(value/13)
        node.dataset.suit=suit
        if(suit%2) node.classList.add('red')
        node.append(el('b',rank(value)),el('i',suits[suit]),el('b',rank(value)))
        const face=rank(value)
        node.setAttribute('aria-label',['Schoppen','Harten','Klaveren','Ruiten'][suit]+' '+({A:'aas',J:'boer',Q:'vrouw',K:'heer'}[face]||face))
    }
    node.setAttribute('role','img')
    return node
}

// The same 20×20 pixel icons appear on the dock, at the table and in the menus.
const paths={
    trio:'M0 5H5V18H0ZM7 1H13V14H7ZM15 5H20V18H15ZM7 16H13V18H7Z',
    stacks:'M1 3H5V16H1ZM8 1H12V16H8ZM15 5H19V16H15ZM1 18H19V20H1Z',
    games:'M3 4H17V6H19V12H20V17H15V15H13V13H7V15H5V17H0V12H1V6H3ZM5 6V8H3V10H5V12H7V10H9V8H7V6ZM12 9V11H14V9ZM15 6V8H17V6Z',
    tour:'M3 1H5V2H11V4H18V13H11V11H5V19H3ZM5 4V9H9V4ZM11 6V11H16V6Z',
    daily:'M4 1H7V4H13V1H16V4H19V19H1V4H4ZM3 8V17H17V8ZM5 10H8V12H5ZM9 10H12V12H9ZM13 10H16V12H13ZM5 13H8V15H5ZM9 13H12V15H9Z',
    cup:'M4 1H16V3H20V9H18V11H15V13H12V16H16V19H4V16H8V13H5V11H2V9H0V3H4ZM2 5V8H4V5ZM16 5V8H18V5ZM6 3V8H8V3Z',
    settings:'M8 0H12V3H15V2H18V5H17V8H20V12H17V15H18V18H15V17H12V20H8V17H5V18H2V15H3V12H0V8H3V5H2V2H5V3H8ZM8 6V8H6V12H8V14H12V12H14V8H12V6Z',
    free:'M3 0H15V2H17V18H15V20H3V18H1V2H3ZM7 4V6H5V8H4V12H7V11H8V14H6V16H12V14H10V11H11V12H14V8H13V6H11V4H10V3H8V4Z',
    boss:'M3 1H5V4H7V6H13V4H15V1H17V5H19V15H16V18H13V16H7V18H4V15H1V5H3ZM4 8V12H8V10H6V8ZM12 10V12H16V8H14V10Z',
    duel:'M1 1H5V3H7V5H9V7H11V5H13V3H15V1H19V5H17V7H15V9H13V11H15V13H17V11H19V13H17V15H19V19H16V17H14V19H12V17H14V15H12V13H8V15H6V17H8V19H6V17H4V19H1V15H3V13H1V11H3V13H5V11H7V9H5V7H3V5H1Z',
    sprint:'M10 0H18V2H16V4H14V6H12V8H18V10H16V12H14V14H12V16H10V18H8V20H6V17H7V14H8V12H2V10H4V8H6V5H8V2H10Z',
    practice:'M2 2H9V3H11V2H18V4H20V17H12V19H8V17H0V4H2ZM2 5V15H8V5ZM12 5V15H18V5Z',
    party:'M2 2H8V9H2ZM12 2H18V9H12ZM2 11H8V13H9V18H0V13H2ZM12 11H18V13H20V18H11V13H12Z',
    star:'M8 1H12V5H14V7H20V9H18V11H16V15H17V19H14V17H11V15H9V17H6V19H3V15H4V11H2V9H0V7H6V5H8Z',
    lock:'M6 1H14V3H16V9H18V19H2V9H4V3H6ZM7 4V9H13V4ZM9 12V16H11V12Z',
    heart:'M2 2H8V4H12V2H18V4H20V10H18V12H16V14H14V16H12V18H8V16H6V14H4V12H2V10H0V4H2Z',
    again:'M7 2H14V4H17V6H19V14H17V16H14V18H6V16H3V13H7V15H13V13H16V7H13V5H7V7H9V10H1V2H4V5H5V4H7Z',
    exit:'M8 2H12V5H9V7H6V9H19V12H6V14H9V16H12V19H8V17H5V15H3V13H1V8H3V6H5V4H8Z',
    pause:'M3 2H8V18H3ZM12 2H17V18H12Z',
    play:'M4 2H7V4H10V6H13V8H16V9H18V11H16V12H13V14H10V16H7V18H4Z',
    chat:'M2 1H18V3H20V14H18V16H9V18H6V20H3V16H2V14H0V3H2ZM4 7V10H6V7ZM9 7V10H11V7ZM14 7V10H16V7Z',
    stats:'M1 10H5V18H1ZM8 3H12V18H8ZM15 6H19V18H15Z'
}
export function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 20 20')
    svg.setAttribute('aria-hidden','true')
    svg.setAttribute('class','icon')
    const path=document.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('fill-rule','evenodd')
    path.setAttribute('d',paths[name]||paths.star)
    svg.append(path)
    return svg
}
export function labeled(text,type,style,fn) {
    const b=button(text,style,fn)
    b.prepend(icon(type))
    return b
}
export function meter(n,max,label) {
    const item=el('progress')
    item.max=max
    item.value=n
    item.setAttribute('aria-label',label)
    return item
}
export function options(items,value,onchange,label) {
    const select=el('select')
    select.setAttribute('aria-label',label)
    for(const [id,title] of items) {
        const option=el('option',title)
        option.value=id
        select.append(option)
    }
    select.value=value
    select.onchange=()=>onchange(select.value)
    return select
}
export function row(...children) {
    const div=el('div','','row')
    div.append(...children)
    return div
}
export function starRow(n) {
    const stars=el('span','','stars')
    stars.setAttribute('role','img')
    stars.setAttribute('aria-label',n+' van 3 sterren')
    for(let i=0;i<3;i++) {
        const s=icon('star')
        if(i>=n) s.classList.add('dim')
        stars.append(s)
    }
    return stars
}
export function clearDialogs() {
    document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close())
}

let timer
export function notify(message) {
    const toast=$('toast')
    clearTimeout(timer)
    toast.textContent=message
    toast.hidden=false
    timer=setTimeout(()=>toast.hidden=true,3200)
}
export async function copy(text,button) {
    try {
        await navigator.clipboard.writeText(text)
        button.textContent='Gekopieerd!'
    } catch {
        const field=el('textarea')
        field.value=text
        field.readOnly=true
        field.rows=3
        field.setAttribute('aria-label','Kopieer deze tekst')
        button.replaceWith(field)
        field.select()
    }
}
