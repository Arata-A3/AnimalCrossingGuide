// 検索窓: 左に虫めがね、右に大きな消すボタンを付けた入力欄を作る（図鑑・チェックリストで使う）
window.searchBox = function (attrs) {
    const icon = (p) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    return `<span class="sbox">${icon('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>')}<input type="search" ${attrs}><button type="button" class="sclr" aria-label="入力を消す">${icon('<path d="M7 7l10 10M17 7 7 17"/>')}</button></span>`;
};
// 消すボタン: 中身を空にして、入力したときと同じ知らせを出す
document.addEventListener('click', (e) => {
    const b = e.target.closest('.sbox .sclr');
    if (!b) return;
    const input = b.parentNode.querySelector('input');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
});
