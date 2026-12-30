#!/usr/bin/env python3
"""Versions de app.js et style.css, à lancer avant chaque push qui les modifie.

  python3 outils/versions.py            met à jour les ?v= de preprod/index.html
  python3 outils/versions.py --prod     copie index.html, app.js, style.css et sw.js de la preprod vers la prod
  python3 outils/versions.py --verifier ne modifie rien, code retour 1 si un ?v= n'est pas à jour

Le ?v= est le début du SHA-256 du fichier : le service worker garde un fichier tant que son ?v= ne change pas,
et refuse de garder un contenu qui ne correspond pas à son ?v= (ancien fichier servi pendant un déploiement).
"""
import hashlib, pathlib, re, shutil, sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
FICHIERS = ('app.js', 'style.css')


def version(f):
    # fins de ligne LF, comme dans le dépôt (un clone Windows peut avoir des CRLF)
    return hashlib.sha256(f.read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:10]


def page_a_jour(dossier):
    page = (dossier / 'index.html').read_bytes().decode('utf-8')
    for nom in FICHIERS:
        page, n = re.subn(rf'(["\']){re.escape(nom)}(\?v=\w*)?\1', rf'\g<1>{nom}?v={version(dossier / nom)}\g<1>', page)
        if n != 1:
            sys.exit(f'{dossier.name}/index.html : {n} référence(s) à {nom}, 1 attendue')
    return page.encode('utf-8')


def main():
    pre = RACINE / 'preprod'
    if '--verifier' in sys.argv:
        mauvais = [str(d / 'index.html') for d in (RACINE, pre)
                   if (d / 'app.js').exists() and page_a_jour(d) != (d / 'index.html').read_bytes()]
        print('Versions pas à jour : ' + ', '.join(mauvais) if mauvais else 'Versions à jour')
        sys.exit(bool(mauvais))
    (pre / 'index.html').write_bytes(page_a_jour(pre))
    if '--prod' in sys.argv:
        for nom in ('index.html', *FICHIERS, 'sw.js'):
            shutil.copyfile(pre / nom, RACINE / nom)
    for nom in FICHIERS:
        print(nom, version(pre / nom))


main()
