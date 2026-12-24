# 手に入れ方の文から括弧を外し、普通の文にする（画面の文に括弧で説明を足さない決まり）。
# make_checklist_data.py から使う。直接動かすと checklist-data.js をその場で書き直す。
import re
import sys

# 決まった言い回しは、先にそのまま置き換える
FIXED = [
    ('ハピパラの事務所（ポキで買える）', 'ハピパラの事務所でポキと交換'),
    ('ローラン（島に来たとき・パニーの島の広場）', '島に来たローランや、パニーの島の広場のローランから買う'),
    ('ローラン（パニーの島の広場だけ）', 'パニーの島の広場のローランからだけ買える'),
    ('離島（かっぺいの船・ハピパラ）', 'かっぺいの船やハピパラで行く離島'),
    ('離島（かっぺいの船）', 'かっぺいの船で行く離島'),
    ('（タヌキ商店・マイル交換など）', '。本はタヌキ商店やマイル交換などで手に入る'),
    ('たぬきちからもらう（DIY教室・島の開発）', 'DIY教室や島の開発でたぬきちからもらう'),
    ('マイル交換（タヌポートで日替わり、', 'タヌポートのマイル交換で日替わり、'),
    ('（一度だけ）', '。一度だけ'),
    ('フーコ（流れ星の夜）にもらう', '流れ星の夜にフーコからもらう'),
    ('たぬきショッピングの季節限定（11月はじめ）', '11月はじめのたぬきショッピングの季節限定'),
    ('飛行場のロドリー（モーリーの相棒のパイロット）', '飛行場のロドリー'),
    ('みしらぬネコと仲良くなる（ゆめみの島など）', 'ゆめみの島などで、みしらぬネコと仲良くなる'),
    ('DIYレシピに料理（こむぎこ・パンなど）がある', 'DIYレシピに、こむぎこやパンなどの料理がある'),
]
VERB_END = tuple('うくぐすつぬぶむるえ') + ('注文',)
STOP = '。、:|'


def _chunk(prefix):
    """括弧の前の、まとまった語（句読点やコロンの後ろから）を返す"""
    i = max(prefix.rfind(c) for c in STOP)
    j = i + 1
    while j < len(prefix) and prefix[j] == ' ':
        j += 1
    return prefix[j:]


def howto(t):
    for a, b in FIXED:
        t = t.replace(a, b)
    # 「マイル交換（タヌポートで日替わり、レシピ 1,000マイル）」の閉じ側の残り
    t = re.sub(r'(タヌポートのマイル交換で日替わり、[^（）]*?)）', r'\1', t)
    t = re.sub(r'DIYレシピ ([\d,]+)マイル（柵。日替わり）', r'柵のDIYレシピ \1マイル。日替わり', t)
    t = re.sub(r'([^、。: ]+の季節)（([^（）]*)）の風船', r'\2、\1の風船', t)
    t = re.sub(r'花火大会（8月の日曜の夜）の、つねきちのいなりくじ（1回500ベル）', '8月の日曜の夜の花火大会で、つねきちのいなりくじを1回500ベルで引く', t)
    t = re.sub(r'たぬきショッピングの季節限定（その年の干支のお正月）', 'たぬきショッピングで、その年の干支のお正月だけの季節限定', t)
    t = re.sub(r'（(\d+)回([\d,]+)ベル）', r'、\1回\2ベル', t)
    t = re.sub(r'」（([\d,]+マイル)）で覚える', r'」を\1で交換して覚える', t)
    t = re.sub(r'（(\d+)月以外、([\d,]+)ベル）', r'で\1月以外に\2ベル', t)
    while True:
        m = re.search(r'（([^（）]*)）', t)
        if not m:
            break
        pre, p, post = t[:m.start()], m.group(1), t[m.end():]
        money = re.fullmatch(r'[\d,]+(ベル|マイル|ポキ)', p)
        if money:
            sep = '、' if pre.endswith(VERB_END) or pre.endswith('買える') else 'で'
            t = pre + sep + p + post
            continue
        x = _chunk(pre)
        head = pre[:len(pre) - len(x)]
        p2 = p.replace('、', 'の')
        if p in ('北半球', '南半球'):
            t = head + p + 'では' + x + post
        elif (post == '' or post.startswith('。')) and ('は' in p or p.endswith(VERB_END + ('い',))):
            # 文の終わりの補足は、後ろに別の文として付ける
            t = pre + '。' + p + post
        elif x.endswith(VERB_END) or x.endswith('買える'):
            sep = 'に' if p.endswith(('あと', 'とき', '日')) else '、'
            t = head + p + sep + x + post
        elif p.endswith(VERB_END) or p.endswith('買える'):
            t = head + p + x + post
        else:
            t = head + p2 + 'の' + x + post
    # 「本は〜で手に入る、たぬきちからもらう」は、ほかの手に入れ方を前へ出す
    t = re.sub(r'レシピの本で覚える。(本は[^。|]*?で手に入る)、([^。|]+)', r'レシピの本で覚えるか、\2。\1', t)
    t = t.replace('4月のイースター、浜辺のビン、4月のイースター、タマゴの風船', '4月のイースターの浜辺のビンやタマゴの風船')
    return t


def line(l):
    f = l.split('|')
    if len(f) >= 3:
        f[2] = howto(f[2])
    return '|'.join(f)


if __name__ == '__main__':
    path = sys.argv[1] if len(sys.argv) > 1 else 'checklist-data.js'
    s = open(path, encoding='utf-8').read()
    head, body = s.split('window.ACG_CHECK = {', 1)
    body = '\n'.join(line(l) for l in body.split('\n'))
    open(path, 'w', encoding='utf-8', newline='\n').write(head + 'window.ACG_CHECK = {' + body)
