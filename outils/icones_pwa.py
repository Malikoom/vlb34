# Génère les icônes PWA depuis logo.jpg.
# Preprod : python3 outils/icones_pwa.py logo.jpg preprod/icons PREPROD
# Prod    : python3 outils/icones_pwa.py logo.jpg icons
import sys
from PIL import Image, ImageDraw, ImageFont
src, out, badge = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv)>3 else ''
logo = Image.open(src).convert('RGB')
def icone(taille, marge, fichier, bas=1.0):
    fond = Image.new('RGB', (taille, taille), 'white')
    t = int(taille*(1-2*marge))
    l = logo.resize((t, t), Image.LANCZOS)
    fond.paste(l, ((taille-t)//2, (taille-t)//2))
    if badge:
        d = ImageDraw.Draw(fond)
        h = int(taille*0.17)
        y=int(taille*bas); d.rectangle([0, y-h, taille, y], fill='#edc406')
        try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(h*0.6))
        except: f = ImageFont.load_default()
        w = d.textlength(badge, font=f)
        d.text(((taille-w)/2, y-h+h*0.18), badge, fill='#173889', font=f)
    fond.save(f'{out}/{fichier}')
icone(192, .06, 'icon-192.png')
icone(512, .06, 'icon-512.png')
icone(512, .2, 'icon-maskable-512.png', .84)
icone(180, .06, 'apple-touch-icon.png')
