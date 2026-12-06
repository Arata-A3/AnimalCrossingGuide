# checklist-data.js を作る。使い方: python gen.py <Norviah の json/data を置いたフォルダ> <出力先>
import json, sys
src, out = sys.argv[1], sys.argv[2]
load = lambda n: json.load(open(f'{src}/{n}.json', encoding='utf-8'))
jp = lambda x: x['translations']['jPja']
SEASON = {'cherry-blossom petals': 'さくらの季節（4月上旬）の風船', 'maple leaves': 'もみじの季節（11月中旬～12月上旬）の風船',
  'mushrooms': 'キノコの季節（11月）の風船', 'snowflakes': 'ゆきのけっしょうの季節（12月中旬～2月）の風船',
  'young spring bamboo': 'はるのタケノコの季節（3～5月）の風船', 'summer shells': 'なつのかいがらの季節（6～8月）の風船',
  'acorns and pine cones': 'どんぐり・まつぼっくりの季節（9～11月）の風船'}
PERS = {'Big Sister': 'アネキ', 'Peppy': '元気', 'Smug': 'キザ', 'Normal': '普通', 'Jock': 'ハキハキ', 'Cranky': 'コワイ', 'Snooty': 'オトナ', 'Lazy': 'ぼんやり'}
RSRC = {('Celeste',): 'フーコ（流れ星の夜）にもらう', ('Pascal',): 'ラコスケにホタテを渡す',
        ('Snowboy',): 'ゆきだるま（12～2月）を上手に作る', ('Fishing',): '釣りでゴミを釣ったときに覚えることがある',
        ("Kapp'n island bottles", 'HHP island bottles'): '離島（カッパの船・ハピパラ）のビン',
        ('Egg bottles', 'Egg balloons'): 'イースターのタマゴの風船・ビン',
        ('All villagers', 'Balloons'): '12月、住民のDIY・オーナメントの風船'}
def recipe_note(x):
    s = (x.get('recipe') or {}).get('source') or []
    if s == ['Balloons']: return SEASON[x.get('seasonEvent')]
    if s[0].endswith(' villagers') and s[0] != 'All villagers':
        return f'{PERS[s[0][:-len(" villagers")]]}の性格の住民がDIY中に教えてくれる'
    return RSRC[tuple(s)]
SEASONAL = {'Winter Solstice': '12月、冬至', 'Prom': 'プロム', 'Big Game Celebration': '2月、アメフトの日',
  'Moon-Viewing Day': '9月、お月見', 'Shamrock Day': '3月、セント・パトリックの日', 'Summer Solstice': '6月、夏至'}
FIXED = {'サンクスギビング': 'サンクスギビング（11月）、フランクリンの頼みを聞く', 'Flick': '虫取り大会でレックスと交換',
  'C.J.': '釣り大会でジャスティンと交換', 'Birthday': '自分の誕生日にもらう', 'Gullivarrr': 'ジョニー（海賊）を助けたお礼',
  'All villagers': 'ハロウィン（10月31日）に住民とアメを交換', 'Mom': '11月にママから届く（北半球）'}
def interior(x):
    n, s = jp(x), x['source']
    if "Nook's Cranny" in s: return 'shop', f'タヌキ商店（{x["buy"]:,}ベル）'
    if 'Saharah' in s:
        c, note = 'saharah', 'ローラン（島に来たとき・ハーヴィの島の商店街）'
        if 'Nintendo' in s: note += '。Ver1.4 のときに手紙で届いた'
    elif s == ["Saharah's Co-op"]: c, note = 'saharah', 'ローラン（ハーヴィの島の商店街だけ）'
    elif s == ['Crafting']: return 'diy', 'DIY。レシピ: ' + recipe_note(x)
    elif 'Nook Miles Redemption' in s:
        note = f'マイル交換（{x["exchangePrice"]:,}マイル）'
        if x.get('sourceNotes') and 'Online' in x['sourceNotes'][0]: note += '。Nintendo Switch Online に入っているとき'
        if 'Nintendo' in s: note += '。Ver1.2 のときにたぬき銀行から手紙で届いた'
        return 'other', note
    elif s == ['Nook Shopping Promotion'] and x.get('sourceNotes'): return 'other', 'サンリオのamiiboカードを読み込む'
    elif 'Nook Shopping Promotion' in s:
        note = 'スーパーマリオのコラボ（たぬきショッピング）'
        if 'Nintendo' in s: note += '。Ver1.8 のときに手紙で届いた'
        return 'other', note
    elif s == ['Nook Shopping Seasonal']:
        ev = x['seasonEvent'].split(' (')[0].split(';')[0]
        return 'other', f'たぬきショッピングの季節限定（{SEASONAL[ev]}）'
    elif s == ['Cyrus']: return 'other', f'ジューンブライド（6月）、ハートのクリスタル{x["exchangePrice"]}個'
    elif s == ['Wardell']: return 'other', f'ハピパラのタクミ（{x["exchangePrice"]:,}ポキ）'
    elif s == ['Franklin']: return 'other', FIXED['サンクスギビング']
    else: return 'other', FIXED[s[0]]
    if x.get('vfx'): note = '動く。' + note
    return c, note
def build(sheet):
    return [f'{jp(x)}|{"|".join(interior(x))}' for x in load(sheet)]
wall, floor, rug = build('Wallpaper'), build('Floors'), build('Rugs')
# Ver3.0（2026年1月）で増えた分。元のデータは Ver2.0 までなので、攻略大百科（gamepedia.jp/ac-switch/archives/62505）から足す
LEGO = 'LEGOのコラボ（Ver3.0）。たぬきショッピングのキャンペーンで注文'
SPLA = 'スプラトゥーンのコラボ（Ver3.0）。スプラトゥーンのamiiboを読み込む（3,000ベル）'
ZELDA = 'ゼルダの伝説のコラボ（Ver3.0）。ゼルダの伝説のamiiboを読み込む（3,000ベル）'
for n in ['カラフル', 'キュート', 'シック', 'モダン']:
    wall.append(f'LEGO®のかべ・{n}|other|{LEGO}（3,000ベル）')
    floor.append(f'LEGO®のゆか・{n}|other|{LEGO}（3,000ベル）')
wall += [f'ゴンズイちくのかべ|other|{SPLA}', f'コログのもりのかべ|other|{ZELDA}']
floor += [f'トリカラバトルのゆか|other|{SPLA}', f'コログのもりのゆか|other|{ZELDA}']
rug.append(f'LEGO®スペースミッションラグ|other|{LEGO}（1,500ベル）')

FENCE_OTHER = {'イースターなさく': 'イースター（4月）のタマゴの風船・ビン', 'こおりのさく': 'ゆきのけっしょうの季節（12月中旬～2月）の風船',
    'いけがき': 'みどりの日（4月）のマイル＋の課題、またはレイジから3日買い物', 'マーメイドなさく': 'ラコスケにホタテを渡す',
    'ハロウィンなさく': 'ハロウィン（10月）、住民のDIY・アメのお礼', 'ウェディングなさく': 'ジューンブライド（6月）、ハーヴィの島'}
fence = []
for x in load('Fencing'):
    n, s = jp(x), x['recipe']['source']
    if s == ['Nook Miles Redemption']: fence.append(f'{n}|miles|マイル交換（タヌポートで日替わり、レシピ 1,000マイル）')
    elif s == ['Custom Fencing in a Flash']: fence.append(f'{n}|miles|マイル交換の「サクっと！さくリメイクBOOK」（2,500マイル）で覚える')
    else: fence.append(f'{n}|other|DIY。{FENCE_OTHER[n]}')

# マイル交換（タヌポート）の品。使ったらなくなるもの（マイルりょこうけん・ベルひきかえけん）は除く
KIND = {'Housewares': 'furn', 'Wallpaper': 'furn', 'Floors': 'furn', 'Rugs': 'furn', 'Recipes': 'recipe', 'Other': 'book'}
fence_names = {l.split('|')[0] for l in fence}
miles = []
for sheet in ['Housewares', 'Wallpaper', 'Floors', 'Rugs', 'Recipes', 'Other', 'Tops', 'Clothing Other', 'Headwear', 'Accessories',
              'Bags', 'Shoes', 'Socks', 'Umbrellas', 'Tools-Goods']:
    for x in load(sheet):
        if 'Nook Miles Redemption' not in (x.get('source') or []): continue
        n = jp(x)
        if n in ('マイルりょこうけん', 'ベルひきかえけん'): continue
        price = x.get('exchangePrice') or next(v['exchangePrice'] for v in x['variations'] if v.get('exchangePrice'))
        k = KIND.get(sheet, 'wear')
        note = f'{price:,}マイル'
        if k == 'recipe': note = f'DIYレシピ {note}' + ('（柵。日替わり）' if n in fence_names else '')
        if x.get('sourceNotes') and 'Online' in x['sourceNotes'][0]: note += '。Nintendo Switch Online に入っているとき'
        miles.append(f'{n}|{k}|{note}')

names = {}
for key, L in [('wall', wall), ('floor', floor), ('rug', rug), ('fence', fence)]:
    for l in L:
        n = l.split('|')[0]
        assert n not in names, (n, key, names.get(n))
        names[n] = key
js = ('// チェックリスト（checklist.html）のデータ。`名前|分類|入手方法` の形。\n'
      '// 元のデータ: Norviah/animal-crossing（コミュニティのデータシートを JSON にしたもの、Ver2.0 まで）。2026年12月6日に取得。\n'
      '// Ver3.0 で増えた壁紙・床・ラグは攻略大百科（gamepedia.jp/ac-switch/archives/62505）から足した。\n'
      '// 同じ名前の品（柵のレシピなど）は、どのリストで印を付けても同じ印になる。\n'
      'window.ACG_CHECK = {\n' + ''.join(f'  {k}: `\n' + '\n'.join(L) + '\n`,\n' for k, L in
      [('wall', wall), ('floor', floor), ('rug', rug), ('fence', fence), ('miles', miles)]) + '};\n')
open(out, 'w', encoding='utf-8', newline='\n').write(js)
from collections import Counter
for k, L in [('wall', wall), ('floor', floor), ('rug', rug), ('fence', fence), ('miles', miles)]:
    print(k, len(L), dict(Counter(l.split('|')[1] for l in L)))
