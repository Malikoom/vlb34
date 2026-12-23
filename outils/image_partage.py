# Génère l'image d'aperçu des liens (WhatsApp, SMS, Messenger…) depuis logo.jpg.
# python3 outils/image_partage.py logo.jpg icons/partage.jpg
# Logo centré : il reste entier si la messagerie recadre l'image en carré. Rester sous 300 Ko (WhatsApp).
import sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
L, H, T = 1200, 630, 570
fond = Image.new('RGB', (L, H), 'white')
logo = Image.open(src).convert('RGB').resize((T, T), Image.LANCZOS)
fond.paste(logo, ((L-T)//2, 10))
d = ImageDraw.Draw(fond)
d.rectangle([0, H-34, L, H], fill='#173889')
d.rectangle([0, H-42, L, H-35], fill='#edc406')
fond.save(out, quality=88)
