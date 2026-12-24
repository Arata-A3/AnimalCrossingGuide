# checklist-data.js を作る。使い方: python gen.py <Norviah の json/data を置いたフォルダ> <出力先>
import json, sys
src, OUT = sys.argv[1], sys.argv[2]
load = lambda n: json.load(open(f'{src}/{n}.json', encoding='utf-8'))
# 日本語では同じ名前になる品（おまわりさんが2匹）は、英語名を付けて分ける
SAME = {"Booker's photo": '（Booker）', "Copper's photo": '（Copper）', "Booker's poster": '（Booker）', "Copper's poster": '（Copper）'}
jp = lambda x: x['translations']['jPja'] + SAME.get(x['name'], '')
SEASON = {'cherry-blossom petals': 'さくらの季節（4月上旬）の風船', 'maple leaves': 'もみじの季節（11月中旬～12月上旬）の風船',
  'mushrooms': 'キノコの季節（11月）の風船', 'snowflakes': 'ゆきのけっしょうの季節（12月中旬～2月）の風船',
  'young spring bamboo': 'はるのわかたけの季節（3～5月）の風船', 'summer shells': 'なつのかいがらの季節（6～8月）の風船',
  'acorns and pine cones': 'どんぐり・まつぼっくりの季節（9～11月）の風船'}
PERS = {'Big Sister': 'アネキ', 'Peppy': '元気', 'Smug': 'キザ', 'Normal': '普通', 'Jock': 'ハキハキ', 'Cranky': 'コワイ', 'Snooty': 'オトナ', 'Lazy': 'ぼんやり'}
RSRC = {('Celeste',): 'フーコ（流れ星の夜）にもらう', ('Pascal',): 'ラコスケにホタテを渡す',
        ('Snowboy',): 'ゆきだるま（12～2月）を上手に作る', ('Fishing',): '釣りでゴミを釣ったときに覚えることがある',
        ("Kapp'n island bottles", 'HHP island bottles'): '離島（かっぺいの船・ハピパラ）のビン',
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
        c, note = 'saharah', 'ローラン（島に来たとき・パニーの島の広場）'
        if 'Nintendo' in s: note += '。Ver1.4 のときに手紙で届いた'
    elif s == ["Saharah's Co-op"]: c, note = 'saharah', 'ローラン（パニーの島の広場だけ）'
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
    elif s == ['Wardell']: return 'other', f'ハピパラのナッティー（{x["exchangePrice"]:,}ポキ）'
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
    wall.append(f'LEGOのかべ・{n}|other|{LEGO}（3,000ベル）')
    floor.append(f'LEGOのゆか・{n}|other|{LEGO}（3,000ベル）')
wall += [f'ゴンズイちくのかべ|other|{SPLA}', f'コログのもりのかべ|other|{ZELDA}']
floor += [f'トリカラバトルのゆか|other|{SPLA}', f'コログのもりのゆか|other|{ZELDA}']
rug.append(f'LEGOスペースミッションラグ|other|{LEGO}（1,500ベル）')

FENCE_OTHER = {'イースターなさく': 'イースター（4月）のタマゴの風船・ビン', 'こおりのさく': 'ゆきのけっしょうの季節（12月中旬～2月）の風船',
    'いけがき': 'みどりの日（4月）のマイル＋の課題、またはレイジから3日買い物', 'マーメイドなさく': 'ラコスケにホタテを渡す',
    'ハロウィンなさく': 'ハロウィン（10月）、住民のDIY・アメのお礼', 'ウェディングなさく': 'ジューンブライド（6月）、パニーの島'}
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


# ---- 家具（床置き・小物・壁掛け・天井）。印は色違いごと（模様は数えない）。内装パーツ（柱・しきり）は持ち物にならないので入れない ----
FISH = {jp(x).replace('　',''): None for x in load('Fish')}
FISH_EN = {x['name']: jp(x) for x in load('Fish')}
BAL = dict(SEASON, ornaments='オーナメントの季節（12月）の風船')
BOOK = 'レシピの本で覚える（タヌキ商店・マイル交換など）'
RSRC1 = {'All villagers': '住民がDIY中に教えてくれる', 'Celeste': 'フーコ（流れ星の夜）にもらう', 'Snowboy': 'ゆきだるま（12～2月）を上手に作る',
  'Pascal': 'ラコスケにホタテを渡す', 'Fishing': '釣りでゴミを釣ったときに覚えることがある', 'Nook Miles Redemption': 'マイル交換（タヌポート）',
  'Tom Nook': 'たぬきちからもらう', 'DIY for Beginners': 'はじめに、たぬきちからもらう', 'Zipper': 'イースター（4月）、ぴょんたろうからもらう',
  'Daisy Mae': 'ウリからもらう（カブを買った日曜日）', 'Jingle': 'クリスマスイブ（12月24日）、ジングルからもらう', 'Jack': 'ハロウィン（10月31日）、パンプキングからもらう',
  'Brewster': '喫茶店のマスターからもらう', 'Leif': 'レイジからもらう', 'Cozy Turkey Day DIY': 'サンクスギビング（11月）のレシピの本',
  'Turkey Day Recipes': 'サンクスギビング（11月）のレシピの本', 'Wildest Dreams DIY': BOOK, 'Test Your DIY Skills': BOOK,
  'Be a Chef! DIY Recipes+': BOOK, 'Basic Cooking Recipes': BOOK, 'Isabelle': 'しずえからもらう', "Kapp'n island bottles": 'かっぺいのボートで行く島の浜辺のビン', 'HHP island bottles': 'ハピパラの島の浜辺のビン',
  'Learning all egg outfit DIYs': 'イースター（4月）、タマゴの服のレシピを全部覚える', 'Hitting a rock': '岩をたたいたときに覚えることがある'}
for e, j in [('earth', 'つちの'), ('leaf', 'はっぱの'), ('sky', 'そらの'), ('stone', 'いしの'), ('water', 'みずの'), ('wood', 'きの')]:
    RSRC1[f'Collecting {e} eggs'] = f'イースター（4月）、{j}タマゴを集めると覚える'
RSRC2 = dict(RSRC1, **{'Niko': 'ハピパラのニコからもらう（別荘づくりを進めたあと）', 'Egg bottles': 'イースター（4月）、浜辺のビン',
  'Egg balloons': 'イースター（4月）、タマゴの風船', 'Pretty Good Tools Recipes': 'マイル交換の「ちょっといいDIYレシピ」で覚える',
  "Nook's Cranny": 'タヌキ商店で買う', 'Blathers': 'フータからもらう（博物館ができるとき）', 'Custom Fencing in a Flash': 'マイル交換の「サクっと！さくリメイクBOOK」で覚える',
  'Digging up clams': 'はじめてアサリを掘ると覚える', 'Breaking 100 axes': 'オノを100本こわすと届く', 'Completing bug Critterpedia': '虫の図鑑を全部埋めると届く',
  'Completing fish Critterpedia': 'サカナの図鑑を全部埋めると届く', 'Helping Gulliver 30 times': 'ジョニーを30回助けると届く',
  'Gold balloon': '島に飛んでくる金色の風船', 'All villagers (while stung)': 'ハチに刺された顔で住民に話しかける', 'Pavé': 'カーニバル（2月）、ベルリーナからもらう',
  'Harvey': 'パニエルからもらう', 'Cyrus': 'ジューンブライド（6月）、カイゾーと交換', "Kapp'n island bottles": '離島（かっぺいの船）の浜辺のビン',
  'HHP island bottles': 'ハピパラの島の浜辺のビン', 'Nook Miles Redemption': 'マイル交換（タヌポート）'})
def recipe_note2(x):
    r = x.get('recipe') or {}
    s = r.get('source') or []
    t = tuple(s)
    if t in RSRC and t != ('All villagers',): return RSRC[t]
    if 'Balloons' in s:
        se = r.get('seasonEvent') or x.get('seasonEvent') or next((v.get('seasonEvent') for v in x.get('variations', []) if v.get('seasonEvent')), None)
        return BAL[se] if se in BAL else '島に飛んでくる風船'
    out = []
    for a in s:
        if a.endswith(' villagers') and a != 'All villagers': out.append(f'{PERS[a[:-len(" villagers")]]}の性格の住民がDIY中に教えてくれる')
        elif a.startswith('Catching a'): out.append(f'{FISH_EN[a.split(" ", 2)[2]]}を釣ると覚える')
        else: out.append(RSRC2[a] if a in RSRC2 else RSRC1[a])
    return '、'.join(out)
MONTH = {"Hinamatsuri": '3月、ひなまつり', "Mother's Day": '5月、母の日', "Father's Day": '6月、父の日', "Valentine's Day": '2月、バレンタイン',
  'Obon': '8月、お盆', 'Tanabata': '7月、七夕', "Children's Day": '5月、こどもの日', 'Moon-Viewing Day': '9月、お月見', 'Winter Solstice': '12月、冬至',
  'Summer Solstice': '6月、夏至', "New Year's Eve": '12月31日', "New Year's Day": '1月、お正月', 'Shōgatsu': '1月、お正月', 'Nanakusa Gayu': '1月、七草がゆ',
  'Lunar New Year': '1～2月、旧正月', 'Shamrock Day': '3月、セント・パトリックの日', 'Marine Day': '7月、海の日', "April Fools' Day": '4月1日',
  'Nature Day': '4月、みどりの日', 'π Day': '3月14日', 'Groundhog Day': '2月2日', 'Day of the Dead': '11月はじめ', 'Silvester': '12月31日',
  'Nochevieja': '12月31日', 'Wedding Season': '6月、ジューンブライド', 'Big Game Celebration': '2月、アメフトの日', 'Prom': 'プロム'}
def seasonal(x):
    se = x.get('seasonEvent') or next((v.get('seasonEvent') for v in x.get('variations', []) if v.get('seasonEvent')), '') or ''
    ev = se.split(' (')[0].split(';')[0]
    if 'Year of the' in se: return 'たぬきショッピングの季節限定（その年の干支のお正月）'
    return f'たぬきショッピングの季節限定（{MONTH[ev]}）' if ev in MONTH else 'たぬきショッピングの季節限定'
MOM_M = {'January': '1月', 'February': '2月', 'March': '3月', 'April': '4月', 'July': '7月', 'August': '8月', 'September': '9月', 'October': '10月'}
xprice = lambda x: next((v['exchangePrice'] for v in x.get('variations', []) if v.get('exchangePrice')), None) or (x.get('recipe') or {}).get('exchangePrice')
# 手に入れ方の分類（タグ）。手に入れ方が複数ある品は「shop,hhp」のように全部を order の順に並べる。
# アップデートの手紙（Nintendo）は過去の配布なので、ほかの手に入れ方があるときは数えない
def tags(s, order, kind):
    s = [a for a in s if a != 'Nintendo'] or s
    got = {kind(a) for a in s} or {order[-1]}
    return ','.join(c for c in order if c in got)
BREW = '喫茶店のマスターと{}日コーヒーを飲む'
def furn_src(x):
    s, notes = x.get('source') or [], ' '.join(x.get('sourceNotes') or [])
    buy = x.get('buy') if x.get('buy', -1) > 0 else next((v.get('buy') for v in x.get('variations', []) if (v.get('buy') or -1) > 0), -1)
    out = []
    for a in s:
        if a == "Nook's Cranny":
            where = '改築後のタヌキ商店' if 'upgraded only' in notes else 'タヌキ商店'
            if 'seasonal slot' in notes: where += 'の季節もの'
            elif 're-buyable' in notes: where += 'の定番（いつでも買える）'
            out.append(f'{where}（{buy:,}ベル）' if buy > 0 else where)
        elif a == 'Crafting': out.append('DIY。レシピ: ' + recipe_note2(x))
        elif a == 'Cooking': out.append('料理。レシピ: ' + recipe_note2(x))
        elif a == 'HHP Office': out.append('ハピパラの事務所（ポキで買える）')
        elif a == 'HHP Café': out.append('ハピパラのカフェ')
        elif a == 'Flick': out.append('レックスに同じ虫を3匹渡すと模型が届く' if 'insects' in notes else '虫取り大会でレックスと交換')
        elif a == 'C.J.': out.append('ジャスティンに同じサカナを3匹渡すと模型が届く' if 'fish' in notes else '釣り大会でジャスティンと交換')
        elif a == 'Nook Shopping Seasonal': out.append(seasonal(x))
        elif a == 'Nook Shopping Daily Selection': out.append('たぬきショッピングの日替わり' + ('（Nintendo Switch Online に入っているとき）' if 'Online' in notes else ''))
        elif a == 'Nook Shopping Promotion':
            out.append('サンリオのamiiboカードを読み込む' if 'Sanrio' in notes else 'ポケットキャンプと連携して、番号を引き換える' if 'Pocket Camp' in notes
                       else 'スーパーマリオのコラボ（たぬきショッピング）')
        elif a == 'Nook Miles Redemption': out.append(f'マイル交換（{x.get("exchangePrice") or xprice(x):,}マイル）')
        elif a == "Katrina's Cleansing Service": out.append('ハッケミィにお祓いしてもらう')
        elif a == 'Gulliver': out.append('ジョニーを助けたお礼')
        elif a == 'Gullivarrr': out.append('ジョニー（海賊）を助けたお礼')
        elif a == 'Cyrus':
            pr = x.get('exchangePrice') or xprice(x)
            out.append(f'ジューンブライド（6月）、ハートのクリスタル{pr}個' if pr else 'ジューンブライド（6月）、リサとカイゾーの撮影を手伝ったお礼')
        elif a == 'Pavé': out.append('カーニバル（2月）、ベルリーナにはねを渡す' if 'feathers' not in notes else 'カーニバル（2月）、ベルリーナに家具を9つもらったあと、にじいろのはねを3つ渡す')
        elif a == 'Franklin': out.append('サンクスギビング（11月）、フランクリンにレシピを全部作ってもらったお礼' if 'all recipes' in notes else 'サンクスギビング（11月）、フランクリンの頼みを聞く')
        elif a == 'Mom':
            m = next((v for k, v in MOM_M.items() if f'in {k} in the Northern' in notes or f'in {k} in both' in notes), '')
            out.append(f'ママから届く（{m}）' if m else 'ママから届く')
        elif a == 'Wardell': out.append(f'ハピパラのナッティー（{x.get("exchangePrice") or xprice(x):,}ポキ）')
        elif a == 'Recycle box': out.append('案内所のリサイクルボックス')
        elif a == 'Nintendo': out.append('アップデートのときに手紙で届いた')
        elif a == 'HHA': out.append('ハッピーホームアカデミーの評価のお礼')
        elif a == 'NookLink': out.append('NookLink（Nintendo Switch Online アプリ）で注文')
        elif a == 'Birthday': out.append('自分の誕生日にもらう')
        elif a == 'Brewster': out.append(BREW.format(notes.split(' on ')[1].split(' ')[0]))
        elif a == 'Blathers': out.append('国際ミュージアムデー（5月）のスタンプラリー')
        elif a == 'Starting items': out.append('はじめから持っている')
        elif a == 'All villagers': out.append('ハロウィン（10月31日）に住民とアメを交換')
        elif a == 'Jingle': out.append('クリスマスイブ（12月24日）、ジングルの頼みを聞く')
        elif a == 'Jack': out.append('ハロウィン（10月31日）、パンプキングからもらう')
        elif a == 'Dodo Airlines': out.append(f'飛行機で{notes.split("after ")[1].split(" ")[0]}回出かけると届く')
        elif a == 'Luna': out.append('ゆめみから手紙で届く')
        elif a == 'Group Stretching': out.append('ラジオ体操に10日参加すると届く')
        elif a == 'Zipper': out.append('イースター（4月）、ぴょんたろうにタマゴを全種類渡す')
        elif a == 'Rover': out.append('メーデーツアー（5月）の迷路のごほうび')
        elif a.startswith('Donating all'):
            out.append({'bugs': '博物館に虫を全部寄贈する', 'fish': '博物館にサカナを全部寄贈する', 'art': '博物館に美術品を全部寄贈する',
                        'fossils': '博物館に化石を全部寄贈する', 'sea': '博物館に海の幸を全部寄贈する'}[a.split()[2]])
        else: raise KeyError(a)
    if 'Crafting' in s and 'All villagers' in s and ('candy' in notes or 'lollipop' in notes):
        out, s = [o for o in out if not o.startswith('ハロウィン')], [a for a in s if a != 'All villagers']
    if 'Nintendo' in s and 'Online' not in notes and 'Nook Shopping Daily Selection' in s:
        out = [o for o in out if not o.startswith('アップデート')] + ['アップデートのときに手紙で届いた']
    cat = tags(s, ['shop', 'diy', 'cook', 'hhp', 'other'], lambda a: 'shop' if a == "Nook's Cranny" else 'diy' if a == 'Crafting'
               else 'cook' if a == 'Cooking' else 'hhp' if a in ('HHP Office', 'HHP Café', 'Wardell') else 'other')
    # レシピの手に入れ方と同じ文は、くり返さない
    out = [o for o in out if not any(q != o and q.endswith('レシピ: ' + o) for q in out)]
    return cat, '。'.join(dict.fromkeys(out))
def variants(x):
    vs, raw = [], x.get('variations') or []
    # 名前のある種類にまじる名前の無い種類は、何ものっていない状態（チェーフィングディッシュ・なべなど）
    named = any(v.get('variation') for v in raw)
    for v in raw:
        t = (v.get('variantTranslations') or {}).get('jPja') if v.get('variation') else 'なし' if named else None
        if t and t not in vs: vs.append(t)
    for t in vs: assert ';' not in t and '|' not in t, t
    return vs
# カタログの色（色違いごとに2つ）を1文字ずつにしたもの。画面ではボタンの前の色の丸になる
COLOR = {'White': 'W', 'Black': 'K', 'Green': 'G', 'Yellow': 'Y', 'Blue': 'B', 'Red': 'R', 'Brown': 'N', 'Gray': 'A',
         'Pink': 'P', 'Beige': 'E', 'Aqua': 'Q', 'Orange': 'O', 'Colorful': 'C', 'Purple': 'V'}
def vfield(x):
    """色違いの欄: `色1;色2;…`。カタログの色があれば `|WK;GG;…` を続ける"""
    vs, raw = variants(x), x.get('variations') or []
    named = any(v.get('variation') for v in raw)
    cols = []
    for t in vs:
        v = next(v for v in raw if ((v.get('variantTranslations') or {}).get('jPja') if v.get('variation') else 'なし' if named else None) == t)
        cols.append(''.join(COLOR[c] for c in (v.get('colors') or [])[:2]))
    return ';'.join(vs) + ('|' + ';'.join(cols) if any(cols) else '')
KINDS = {'Housewares': 'floor', 'Miscellaneous': 'misc', 'Wall-mounted': 'wallm', 'Ceiling Decor': 'ceil'}
furn, VAR = [], {}
for sheet, kind in KINDS.items():
    for x in load(sheet):
        n = jp(x)
        cat, note = furn_src(x)
        if x.get('vfx'): note = '動く。' + note
        vs = vfield(x)
        VAR[n] = vs
        furn.append(f'{n}|{cat}|{note}|{kind}|{vs}')

# ---- 曲・化石・美術品・ポスター・写真・ハニワ ----
music = []
for x in load('Music'):
    n = jp(x)
    if n.startswith('はずれ'): continue
    notes = ' '.join(x.get('sourceNotes') or [])
    if 'Hidden' in notes: music.append(f'{n}|secret|とたけけのライブ（土曜の夜）で曲名をリクエストしたときだけもらえる。売っていない')
    elif 'birthday' in notes: music.append(f'{n}|secret|自分の誕生日に、とたけけのライブを聴くともらえる。売っていない')
    elif 'first time' in notes: music.append(f'{n}|secret|とたけけのライブをはじめて聴いたときにもらえる。売っていない')
    else: music.append(f'{n}|sale|とたけけのライブ（土曜の夜）でリクエストする、またはたぬきショッピングの日替わり（{x["buy"]:,}ベル）')
fossil = [f'{jp(x)}|fossil|化石を掘って、フータに鑑定してもらう' for x in load('Fossils')]
AKIND = {'Housewares': 'floor', 'Miscellaneous': 'misc', 'Wall-mounted': 'wallm'}
# 偽物のある品は、本物と偽物が別にカタログに載るので「本物;偽物」の2つに分けて印を付ける
# 偽物の見分け方（Nookipedia の Forgery/New Horizons から）
FAKE = {'academic painting': '偽物は右上にコーヒーのしみがある',
  'amazing painting': '偽物はまん中の黒い服の男が帽子をかぶっていない',
  'basic painting': '偽物は少年に前髪がある',
  'detailed painting': '偽物は花が紫色で、左のはしに印とサインが無い（本物は花が青い）',
  'famous painting': '偽物は女性のまゆが上がっている',
  'graceful painting': '偽物は首の白いえりが無く、女性が絵いっぱいに大きい。ときどき違う向きを見る',
  'jolly painting': '偽物は胸のアーティチョークが無い',
  'moving painting': '偽物は右の女性の後ろが木ではなく空になっている',
  'quaint painting': '偽物は注いでいる牛乳が太い',
  'scary painting': '偽物はまゆが内側に上がって悲しそうな顔。ときどき笑う（本物は怒った顔）',
  'scenic painting': '偽物は左下の狩人が1人（本物は2人）',
  'serene painting': '偽物は抱いているオコジョが白と黒のまだら（本物は真っ白）',
  'solemn painting': '偽物は奥の男が手を振るように右腕を上げている',
  'wild painting left half': '偽物は雷神が緑色（本物は白）',
  'wild painting right half': '偽物は風神が白色（本物は緑）',
  'wistful painting': '偽物は耳かざりが星の形（本物は丸）。ときどきまばたきする',
  'ancient statue': '偽物は頭にアンテナがあり、夜に目が光る',
  'beautiful statue': '偽物は首かざりを付けている',
  'gallant statue': '偽物は腕と腰の間に本をはさんでいる',
  'informative statue': '偽物は青くて夜に光る（本物は灰色）',
  'motherly statue': '偽物は舌を出している',
  'mystic statue': '偽物は右耳に耳かざりがある',
  'robust statue': '偽物は右の手首に腕時計をしている',
  'rock-head statue': '偽物は口もとが少し笑っている',
  'tremendous statue': '偽物は頭の上にふたがある（本物は上が開いている）',
  'valiant statue': '偽物は左右が逆で、左足が前に出ている',
  'warrior statue': '偽物はシャベルを持っている'}
art = [f'{jp(x)}|art|つねきちの船で本物を{x["buy"]:,}ベルで買う。' + (
           f'偽物も別にカタログに載る。見分け方: {FAKE[x["name"]]}|{AKIND[x["category"]]}|本物;偽物'
           if any(jp(y) == jp(x) and not y["genuine"] for y in load("Artwork")) else f'偽物はない|{AKIND[x["category"]]}|')
       for x in load('Artwork') if x['genuine']]
POSTER_NOTE = {'villager': 'たぬきショッピング（1,000ベル）。住民が島に住んだあと、またはパニーの島に呼んだあと',
               'amiibo': 'たぬきショッピング（1,000ベル）。パニーの島に amiibo で呼んだあと', 'plain': 'たぬきショッピング（1,000ベル）'}
poster = []
for x in load('Posters'):
    notes = ' '.join(x.get('sourceNotes') or [])
    k = 'villager' if 'lives in your town' in notes else 'amiibo' if 'amiibo' in notes else 'plain'
    poster.append(f'{jp(x)}|{"villager" if k == "villager" else "npc"}|{POSTER_NOTE[k]}|wallm|')
PHOTO = {'High Friendship': ('villager', '住民と仲良くなって、プレゼントのお返しなどでもらう'), 'Lottie': ('npc', '特別なキャラの amiibo を使って、パニーの島で撮影する'),
         'NookLink': ('npc', 'NookLink（Nintendo Switch Online アプリ）で注文'), 'Blathers': ('npc', '喫茶店のマスターと何日もコーヒーを飲む'),
         'Check Toy Day stockings the day after Toy Day': ('npc', '12月25日の朝、クリスマスイブにかけた靴下を見る'), 'Niko': ('npc', 'ハピパラのニコと仲良くなる'),
         'Rover': ('npc', 'みしらぬネコと仲良くなる（ゆめみの島など）'), 'Wardell': ('npc', 'ハピパラのナッティーと仲良くなる')}
photo = [f'{jp(x)}|{PHOTO[x["source"][0]][0]}|{PHOTO[x["source"][0]][1]}|misc|' for x in load('Photos')]
gyroid = []
for x in load('Gyroids'):
    note = '雨の次の日などに出る「はにわのかけら」を埋めて水をやり、次の日に掘り出す' if x['source'] == ['Dig Spot'] else BREW.format(50) + 'ともらえる'
    gyroid.append(f'{jp(x)}|{"dig" if x["source"] == ["Dig Spot"] else "other"}|{note}|floor|{vfield(x)}')

# ---- 服（種類ごと。印は色違いごと） ----
WKIND = {'Tops': 'tops', 'Bottoms': 'bottoms', 'Dress-Up': 'dress', 'Headwear': 'head', 'Accessories': 'acc', 'Bags': 'bag',
         'Shoes': 'shoes', 'Socks': 'socks', 'Umbrellas': 'umbrella', 'Clothing Other': 'wother'}
MOM_M['December'] = '12月'
# 服のスタイル（住民の好み）。ことのテーマ（デイリーなど）は元データの日本語名を使う
STYLE = {'Simple': 'シンプル', 'Cute': 'キュート', 'Active': 'アクティブ', 'Elegant': 'エレガント', 'Gorgeous': 'ゴージャス', 'Cool': 'クール'}
def wear_src(x):
    s, notes = x.get('source') or [], ' '.join(x.get('sourceNotes') or [])
    buy = x.get('buy') if (x.get('buy') or -1) > 0 else next((v.get('buy') for v in x.get('variations', []) if (v.get('buy') or -1) > 0), -1)
    pr = f'（{buy:,}ベル）' if buy > 0 else ''
    out = []
    for a in s:
        if a == 'Able Sisters': out.append(f'エイブルシスターズ{pr}' + ('。島に来たきぬよの店でも買える' if 'Mabel' in notes else ''))
        elif a == 'Kicks': out.append(f'シャンク{pr}')
        elif a == "Kicks' Co-op": out.append('パニーの島のシャンク')
        elif a == 'Label': out.append('ことのから、コーディネートのお題のお礼にもらう。次の日からエイブルシスターズでも売る')
        elif a == 'HHP Office': out.append('ハピパラの仕事着')
        elif a == 'HHP Apparel Shop': out.append('ハピパラの服の店（DJ KK のとき）')
        elif a == 'Jack': out.append('ハロウィン（10月31日）、パンプキングにアメをあげる')
        elif a == 'Isabelle': out.append('しずえからもらう')
        elif a == 'Tom Nook': out.append('たぬきちからもらう')
        elif a == 'Pascal': out.append('ラコスケにホタテを渡す')
        elif a == 'Group Stretching': out.append('ラジオ体操に3日参加すると届く')
        else: out.append(furn_src(dict(x, source=[a]))[1])
    if 'fireworks' in notes.lower(): out.append('花火大会（8月）')
    cat = tags(s, ['able', 'kicks', 'shop', 'diy', 'other'], lambda a: 'able' if a in ('Able Sisters', 'Label') else 'kicks' if a in ('Kicks', "Kicks' Co-op")
               else 'shop' if a == "Nook's Cranny" else 'diy' if a == 'Crafting' else 'other')
    return cat, '。'.join(dict.fromkeys(o for o in out if o))
wear = []
for sheet, kind in WKIND.items():
    for x in load(sheet):
        n = jp(x)
        cat, note = wear_src(x)
        vs = vfield(x)
        VAR.setdefault(n, vs)
        sty = ','.join(dict.fromkeys(STYLE[t] for t in x.get('styles') or []))
        thm = ','.join(dict.fromkeys((x.get('themesTranslations') or {})[t]['jPja'] for t in x.get('themes') or []))
        wear.append(f'{n}|{cat}|{note}|{kind}|{vs}' + ('' if '|' in vs else '|') + f'|{sty}|{thm}')

# マイル交換の家具にも色違いを付ける（家具のリストと同じ印になる）
miles = [l + ('|furn|' + VAR[l.split('|')[0]] if VAR.get(l.split('|')[0]) else '') for l in miles]

# Ver3.0 で増えた家具（攻略大百科 gamepedia.jp/ac-switch/archives/62505・61840・62381・62093・61785 から）。
# 色違いはどのページにも無いので、1種類1つの印にする。種類（床置き・小物・壁掛け）は名前からの見立て
HOTEL = 'リゾートホテル（Ver3.0）。ホテルの入り口でホテルクーポン{}枚と交換'
V3 = [(HOTEL, 'misc', 'ホテルのマグカップ 10,ホテルのスノーグローブ 50,アイスペール 40,カトラリー 40,ガラスピッチャー 60,ねこのぬいぐるみ 120,マグカップシェルフ 150'),
      (HOTEL, 'wallm', 'ホテルのペナント 15,ホテルのかべかけどけい 30,ホテルのタオルラック 40,かべかけほんだな 100,だいりせきのかべかけどけい 200'),
      (HOTEL, 'floor', 'まるいクッション 20,オーガスタ 80,パンパスグラス 80,スーツケース 100,はなちょうず 150,シンプルながいとう 300,カラフルランタンのアーチ 400,'
       'ワイヤーなマガジンラック 100,ワイヤーなランプ 100,ワイヤーなチェア 150,ワイヤーなシェルフ 200,ワイヤーなテーブル 250,'
       'わふうモダンなついたて 80,わふうモダンなフロアランプ 100,わふうモダンなざいす 150,わふうモダンなかざりだな 200,わふうモダンなベッド 250,'
       'キッズパーテーション 80,キッズカー 250,キッズシーソー 250,キッズスライダー 300,キッズハウス 400,'
       'だいりせきのテーブル 300,だいりせきのせんめんだい 450,だいりせきのキッチン 500,だいりせきのだんろ 500'),
      ('任天堂のコラボ（Ver3.0）。ホテルの条件を満たしたあと、ホテルクーポン{}枚と交換', 'misc',
       'ウルトラハンド 200,ウルトラマシン 200,ラブテスター 200,Nintendo Switch 2 222,ファミリーコンピュータ 500,NES 500,ディスクシステム 500,'
       'ゲームボーイ 500,スーパーファミコン 500,Super NES（US） 500,Super NES 500'),
      (LEGO + '（{}ベル）', 'floor', 'LEGOアーケードゲーム 3500,LEGOウメのはな 2500,LEGOソファ 1800,LEGOだんろ 5000,LEGOテーブル 2500,'
       'LEGOパーテーション 1200,LEGOベッド 2800,LEGODIYさぎょうだい 2200'),
      ('ゼルダの伝説のコラボ（Ver3.0）。ゼルダの伝説のamiiboを読み込み、たぬきショッピングで注文（{}ベル）', 'floor',
       'くちたガーディアン 3000,ゾナウのにんしょうもん 3000,トライフォース 3333,マスターソード 5000,めがみぞう 2500,トリィロッド 13330'),
      ('ゼルダの伝説のコラボ（Ver3.0）。ゼルダの伝説のamiiboを読み込み、たぬきショッピングで注文（{}ベル）', 'misc',
       'ハート 350,ハートのうつわ 2000,ひめしずか 700,ようせいのビン 1000,ルピー 350,ときのオカリナ 2500'),
      ('スプラトゥーンのコラボ（Ver3.0）。スプラトゥーンのamiiboを読み込み、たぬきショッピングで注文（{}ベル）', 'floor',
       'イカすロッカー 1350,イカのジュークボックス 2000,イカバンカー 1000,カニタンク 2500,マンタローなベンチ 3330,'
       'フェスかんばん・ひだり 1000,フェスかんばん・まんなか 1000,フェスかんばん・みぎ 1000'),
      ('スプラトゥーンのコラボ（Ver3.0）。スプラトゥーンのamiiboを読み込み、たぬきショッピングで注文（{}ベル）', 'misc',
       'きんイクラ 1500,スーパーサザエ 1500,スプラシューター 700')]
for note, kind, items in V3:
    for it in items.split(','):
        n, price = it.rsplit(' ', 1)
        furn.append(f'{n}|other|{note.format(f"{int(price):,}")}|{kind}|')
# Ver3.0.2（2026年4月）の配布（gamewith.jp/gamedb/4215/articles/56308）。種類（床置き）は見立て
furn.append('はっぱのオブジェ|other|Ver3.0.2 の配布（2026年4月）。アップデートすると家のポストに届く|floor|')

# Ver3.0 で増えた服（同じページから。色違いは無し。種類はページの分類からの見立て）
ZEL = 'ゼルダの伝説のコラボ（Ver3.0）。ゼルダの伝説のamiiboを読み込み、たぬきショッピングで注文（{}ベル）'
SPL = 'スプラトゥーンのコラボ（Ver3.0）。スプラトゥーンのamiiboを読み込み、たぬきショッピングで注文（{}ベル）'
V3W = [(HOTEL, 'head', 'ホテルのバンダナ 8'), (HOTEL, 'umbrella', 'ホテルのかさ 15'),
       (HOTEL, 'tops', 'ホテルのTシャツ・ブルー 10,ホテルのTシャツ・ホワイト 10,ホテルのアロハ・オレンジ 15,ホテルのアロハ・ブルー 15,'
        'ホテルのカーディガン・オレンジ 15,ホテルのカーディガン・ブルー 15'),
       (LEGO + '（{}ベル）', 'tops', 'LEGOブロックＴシャツ 2000,LEGOミニフィギュアＴシャツ 2000,LEGOロゴＴシャツ 2000'),
       (ZEL, 'head', 'トリィのカチューシャ 1500,えいけつのかみ 2000,こだいのひめぎみのかみ 2000,リンクのぼうし 2000'),
       (ZEL, 'acc', 'ムジュラのかめん 2500'), (ZEL, 'bottoms', 'ハイリアのズボン 1800'),
       (ZEL, 'tops', 'えいけつのふく 2300,チューリのふく 1200,リンクのふく 2300'), (ZEL, 'dress', 'ミネルのふく 1200,こだいのひめぎみのふく 3000'),
       (ZEL, 'shoes', 'こだいのひめぎみのサンダル 1600,ハイリアのブーツ 1600'), (ZEL, 'bag', 'ゆうしゃのけんとたて 5000'),
       (SPL, 'head', 'コジャケのカチューシャ 1500,インクリングのあたま 2000,オクトリングのあたま 2000'), (SPL, 'bottoms', 'インクリングのボトムス 1200'),
       (SPL, 'tops', 'イカバッテンスウェット 2000,ウツホのふく 1200,サキイカホワイト 2000,ヒーロースーツレプリカ 3333,フウカのふく 1200,ヤコナイロンヴィンテージ 2300'),
       (SPL, 'shoes', 'シアンビーンズ 1800,ピンクビーンズ 1800,パワーリセットHi 2000,ヒーローブーツレプリカ 3333'), (SPL, 'bag', 'インクタンク 2500')]
for note, kind, items in V3W:
    for it in items.split(','):
        n, price = it.rsplit(' ', 1)
        wear.append(f'{n}|other|{note.format(f"{int(price):,}")}|{kind}|')

# ---- DIYレシピ（料理を含む）。印は「名前のレシピ」で、作れる品そのものの印とは別 ----
RKIND = {'Housewares': 'floor', 'Miscellaneous': 'misc', 'Wall-mounted': 'wallm', 'Ceiling Decor': 'ceil', 'Wallpaper': 'interior',
         'Floors': 'interior', 'Rugs': 'interior', 'Equipment': 'wear', 'Tools': 'tool', 'Savory': 'cook', 'Sweet': 'cook', 'Other': 'other'}
def rcat1(a):
    if 'villagers' in a: return 'villager'
    if a in ('Balloons', 'Gold balloon', 'Egg balloons'): return 'balloon'
    if 'bottles' in a: return 'bottle'
    if a == 'Celeste': return 'celeste'
    if a in ('Nook Miles Redemption', 'Custom Fencing in a Flash', 'Pretty Good Tools Recipes', "Nook's Cranny") or a in BOOK_NAMES: return 'buy'
    return 'other'
rcat = lambda s: tags(s, ['villager', 'balloon', 'bottle', 'celeste', 'buy', 'other'], rcat1)
BOOK_NAMES = {k for k, v in RSRC1.items() if v == BOOK} | {'Cozy Turkey Day DIY', 'Turkey Day Recipes', 'DIY for Beginners'}
# 服のレシピは訳が色の名前になっているので、英語名から服の名前を引く
EN_JP = {y['name']: jp(y) for sh in WKIND for y in load(sh)}
recipe = []
for x in load('Recipes'):
    s = x.get('source') or []
    out = []
    for a in s:
        if a == 'Balloons':
            se = x.get('seasonEvent')
            out.append(BAL[se] if se in BAL else '島に飛んでくる風船')
        elif a.endswith(' villagers') and a != 'All villagers': out.append(f'{PERS[a[:-len(" villagers")]]}の性格の住民がDIY中に教えてくれる')
        elif a.startswith('Catching a'): out.append(f'{FISH_EN[a.split(" ", 2)[2]]}を釣ると覚える')
        elif a == 'Tom Nook' and 'Nook Miles' not in ' '.join(x.get('sourceNotes') or []): out.append('たぬきちからもらう（DIY教室・島の開発）')
        else: out.append(RSRC2[a])
    if x.get('exchangePrice') and 'Nook Miles Redemption' in s: out = [f'マイル交換（{x["exchangePrice"]:,}マイル）' if o.startswith('マイル交換（タヌポート') else o for o in out]
    if x.get('buy', -1) > 0 and "Nook's Cranny" in s: out = [f'タヌキ商店で{x["buy"]:,}ベル' if o == 'タヌキ商店で買う' else o for o in out]
    n = EN_JP[x['name']] if x['category'] == 'Equipment' else jp(x)
    recipe.append(f'{n}|{rcat(s)}|{"、".join(dict.fromkeys(out))}|{RKIND[x["category"]]}|')

# ---- どうぐ・グッズ（印は色違いごと） ----
RAFFLE = {"Redd's Raffle": '花火大会（8月の日曜の夜）の、つねきちのいなりくじ（1回500ベル）',
          "Redd's Co-op Raffle": 'パニーの島の広場の、つねきちのいなりくじ'}
def tool_src(x):
    s, notes = x.get('source') or [], ' '.join(x.get('sourceNotes') or [])
    out = []
    for a in s:
        if a in RAFFLE: out.append(RAFFLE[a])
        elif a in ('Wilbur', "Kapp'n"): out.append('ツアーの離島で、飛行場のロドリー（モーリーの相棒のパイロット）や船のかっぺいから買える')
        elif a == 'Isabelle': out.append('12月31日、しずえからもらう')
        elif a == 'Tom Nook': out.append('カウントダウン（12月31日）、たぬきちからもらう')
        elif a == 'Brewster': out.append('喫茶店でテイクアウトする')
        elif a == 'May Day Tour': out.append('メーデーツアー（5月）の迷路のごほうび')
        elif a == 'Group Stretching': out.append(f'ラジオ体操に{notes.split(" on ")[1].split(" ")[0]}日参加すると届く')
        else: out.append(furn_src(dict(x, source=[a]))[1])
    cat = tags(s, ['shop', 'diy', 'raffle', 'other'], lambda a: 'shop' if a == "Nook's Cranny" else 'diy' if a == 'Crafting'
               else 'raffle' if 'Raffle' in a else 'other')
    if 'outside of August' in notes: out = [o.replace('タヌキ商店（', 'タヌキ商店（8月以外、') for o in out]
    return cat, '。'.join(dict.fromkeys(o for o in out if o))
tool = []
for x in load('Tools-Goods'):
    n = jp(x)
    cat, note = tool_src(x)
    tool.append(f'{n}|{cat}|{note}|tool|{vfield(x)}')

# ---- いなりくじ（景品の番号の順。印はどうぐ・グッズと同じ名前で共通） ----
KUJI = {
    'fw': ['あかいてもちはなび', 'あおいてもちはなび', 'おきはなび', 'シャボンだま', 'うちわ', 'かざぐるま', 'ふきもどし',
           'あおいふうせん', 'あかいふうせん', 'きいろのふうせん', 'みどりのふうせん', 'ピンクのふうせん',
           'ソーダアイスキャンディー', 'オレンジアイスキャンディー', 'チョコレートアイスキャンディー',
           'わたあめ', 'メロンのわたあめ', 'ラムネのわたあめ', 'イチゴのわたあめ',
           'タピオカミルクティー', 'タピオカミルクコーヒー', 'タピオカいちごミルク', 'タピオカマンゴーミルク', 'タピオカまっちゃミルク'],
    'plaza': ['もものせんす', 'そらいろのせんす', 'わかくさのせんす', 'だいだいのせんす',
              'バニラアイスクリーム', 'チョコレートアイスクリーム', 'ストロベリーアイスクリーム',
              'ソーダ&レモンのダブルアイス', 'メロン&チーズのダブルアイス', 'オレンジ&ミントのダブルアイス',
              'バニラソフトクリーム', 'チョコレートソフトクリーム', 'まっちゃ&バニラソフト', 'ストロベリー＆バニラソフト', 'レインボーソフトクリーム',
              'オレンジのかんジュース', 'グレープのかんジュース', 'リンゴのかんジュース', 'りょくちゃのかんドリンク', 'こうちゃのかんドリンク',
              'かんコーヒー', 'かんのスポーツドリンク', 'ソーダのかんジュース',
              'チョコドーナツ', 'まっちゃドーナツ', 'ストロベリードーナツ', 'ホワイトチョコドーナツ',
              'ポケットブック', 'ポケットマガジン', 'カラフルスティックライト'],
}
TOOL = {l.split('|')[0]: l.split('|') for l in tool}
# おきはなびは元データでは「Other」のシートにあり、どうぐのリストに無い
for x in load('Other'):
    if x['name'] == 'fountain firework':
        TOOL[jp(x)] = f'{jp(x)}|{tool_src(x)[0]}|{tool_src(x)[1]}|tool|{vfield(x)}'.split('|')
kuji = []
for c, names in KUJI.items():
    for i, n in enumerate(names, 1):
        f = TOOL[n]
        kuji.append(f'{n}|{c}|{f[2]}|{c}|{f[4]}|{f[5] if len(f) > 5 else ""}|{i}')

LISTS = [('wall', wall), ('floor', floor), ('rug', rug), ('fence', fence), ('tool', tool), ('kuji', kuji), ('miles', miles), ('furn', furn), ('wear', wear), ('recipe', recipe), ('music', music),
         ('fossil', fossil), ('art', art), ('gyroid', gyroid), ('photo', photo), ('poster', poster)]
# 印の名前（色違いのある品は「名前（色）」）が、違う品どうしでぶつからないか確かめる
owner = {}
for key, L in LISTS:
    for l in L:
        f = l.split('|')
        marks = ([f'{f[0]}のレシピ'] if key == 'recipe' or (key == 'miles' and f[1] == 'recipe')
                 else [f'{f[0]}（{v}）' for v in f[4].split(';')] if len(f) > 4 and f[4] else [f[0]])
        for m in marks:
            assert owner.get(m, (key, f[0]))[1] == f[0] or key == 'miles' or owner[m][0] == 'miles', (m, key, owner.get(m))
            owner[m] = (key, f[0])
    assert len({l.split('|')[0] for l in L}) == len(L), key
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import noparen
LISTS = [(k, [noparen.line(l) for l in L]) for k, L in LISTS]
js = ('// チェックリスト（checklist.html）のデータ。`名前|分類|入手方法` の形。家具などは `名前|分類|入手方法|種類|色1;色2;…`。\n'
      '// 分類（手に入れ方）が複数ある品は `shop,hhp` のようにカンマで並べる。\n'
      '// 色違いの後ろはカタログの色（2文字ずつ）。服はさらに後ろに、スタイルとことのテーマ（どちらもカンマで並べる）。いなりくじは7番目が景品の番号。\n'
      '// 元のデータ: Norviah/animal-crossing（コミュニティのデータシートを JSON にしたもの、Ver2.0 まで）。2026年12月6日・15日に取得。\n'
      '// Ver3.0 で増えた壁紙・床・ラグ・家具・服は攻略大百科（gamepedia.jp/ac-switch/archives/62505 など）から足した（色違いは無し）。\n'
      '// 同じ名前の品（マイル交換の家具など）は、どのリストで印を付けても同じ印になる。\n'
      '// DIYレシピ（recipe と、マイル交換の recipe）の印は「名前のレシピ」で、作った品そのものの印とは別。\n'
      'window.ACG_CHECK = {\n' + ''.join(f'  {k}: `\n' + '\n'.join(L) + '\n`,\n' for k, L in LISTS) + '};\n')
open(OUT, 'w', encoding='utf-8', newline='\n').write(js)
from collections import Counter
for k, L in LISTS:
    nv = sum(max(1, len(l.split('|')[4].split(';'))) if len(l.split('|')) > 4 and l.split('|')[4] else 1 for l in L)
    print(k, len(L), 'marks', nv, dict(Counter(l.split('|')[1] for l in L)))
