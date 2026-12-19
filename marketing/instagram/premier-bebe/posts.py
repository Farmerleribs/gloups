import sys; sys.path.insert(0, '/home/claude/carrousel')
from car import *
O = '/home/claude/carrousel/out'; os.makedirs(O, exist_ok=True)

# ---- 1. Il a encore faim ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il a', False), ('encore', True)], [('faim ?!', False)]], 'Oui. Et c\'est (très) normal.', N, f'{O}/faim-1.png')
slide(S, 1, '8 à 12 tétées\npar 24 heures.', 'C\'est la moyenne au démarrage de l\'allaitement. Oui, nuit comprise.', 'Non, il ne vous fait pas une blague.', 2, N, f'{O}/faim-2.png')
slide(S, 2, 'À la demande,\npas à la montre.', 'L\'allaitement reste à la demande. Son rythme devient plus régulier petit à petit, selon ses besoins.', 'Le chronomètre, c\'est lui.', 3, N, f'{O}/faim-3.png')
slide(S, 3, 'Les premiers\nsignes d\'éveil.', 'Il cligne des yeux, bouge les mains, la langue ou la bouche, s\'agite un tout petit peu. Au début, les tétées se font à l\'éveil.', 'Les premiers jours, il ne « demande » pas toujours vraiment à manger.', 4, N, f'{O}/faim-4.png')
slide(S, 4, 'Il pleure ?\nPas forcément la faim.', 'Il peut se réveiller d\'un cycle de sommeil, ou avoir besoin de réconfort, de bras, ou de dormir.', 'Bébé pleure, donc il a faim : pas toujours.', 5, N, f'{O}/faim-5.png')
slide(S, 5, 'Les tétées de nuit\nont un rôle.', 'Elles sont très souvent nécessaires pour entretenir la production de lait. Le sommeil de nuit se met en place en général entre 2 et 4 mois.', 'Courage. Ça se met en place.', 6, N, f'{O}/faim-6.png')
source(S, ['Santé.fr, « Rythme des tétées », contenu mpedia (Association Française de Pédiatrie Ambulatoire), publié le 11/12/2025.', 'Combien de tétées depuis ce matin ? Dans Gloups, un tap et c\'est compté, pour toute la famille.'], 7, N, f'{O}/faim-7.png')

# ---- 2. Au biberon ----
S = 'Premier bébé'; N = 6
cover(S, [[('Au biberon :', False)], [('les', False), ('repères', True)]], 'Pour arrêter de compter les ml à 3 h du matin.', N, f'{O}/bib-1.png')
slide(S, None, 'Les repères, mois\npar mois.', 'Des moyennes : le nombre et la quantité varient d\'un bébé à l\'autre, et d\'un jour à l\'autre.', None, 2, N, f'{O}/bib-2.png', mas=False,
      extra=card([('1 mois', '6 biberons de 120 ml'), ('2 mois', '5 biberons de 150 ml'), ('3 mois', '4 biberons de 180 ml'), ('4 mois', '4 biberons de 210 ml')]))
slide(S, 1, 'Il a laissé 20 ml ?\nOn ne force pas.', 'Il faut respecter son appétit et ne jamais le forcer à terminer un biberon.', 'Le biberon fini n\'est pas une médaille.', 3, N, f'{O}/bib-3.png')
slide(S, 2, '25 à 30 g par jour,\npuis 20 g.', 'C\'est la prise de poids moyenne au début, puis jusqu\'à 4 mois. Les courbes de croissance montrent si l\'alimentation est adaptée.', None, 4, N, f'{O}/bib-4.png')
slide(S, 3, 'Une pesée\npar semaine suffit.', 'Pas besoin de le peser tous les jours : une fois par semaine pendant les premiers mois.', 'Oui, même si la balance est juste là.', 5, N, f'{O}/bib-5.png')
source(S, ['Santé.fr, « Entre 0 et 4 mois, quels sont les besoins alimentaires de mon bébé ? », contenu mpedia (Association Française de Pédiatrie Ambulatoire).', 'Biberons et pesées notés dans Gloups : la courbe de poids se trace toute seule.'], 6, N, f'{O}/bib-6.png')

# ---- 3. Les pleurs ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il pleure.', False)], [('Beaucoup.', True)]], 'C\'est normal, et ça passe. On vous explique.', N, f'{O}/pleurs-1.png')
slide(S, 1, '2 à 3 heures\npar jour.', 'Un bébé en bonne santé peut pleurer jusqu\'à 2 à 3 heures chaque jour.', 'Vous n\'êtes pas de mauvais parents. Il est juste bébé.', 2, N, f'{O}/pleurs-2.png')
slide(S, 2, 'Un pic vers\n6 semaines.', 'Les pleurs atteignent un pic autour de l\'âge de 6 semaines.', 'Le pic, ça veut dire qu\'après, ça descend.', 3, N, f'{O}/pleurs-3.png')
slide(S, 3, 'Ce n\'est pas\nun caprice.', 'Il ne pleure pas pour vous embêter, mais parce qu\'il a besoin de quelque chose.', 'Il ne sait pas encore ce qu\'est un caprice.', 4, N, f'{O}/pleurs-4.png')
slide(S, 4, 'Calme, lumière douce,\nbras.', 'Un environnement calme, moins de lumière, le bercer, lui faire un câlin. Et quand c\'est possible, passer le relais à l\'autre parent ou à un autre adulte.', 'Le relais, c\'est une stratégie.', 5, N, f'{O}/pleurs-5.png')
slide(S, 5, 'À bout ? Posez-le.\nNe le secouez jamais.', 'Couchez-le en sécurité dans son lit, sur le dos, sans objet autour de lui. Secouer un bébé peut le laisser handicapé à vie, voire le tuer.', None, 6, N, f'{O}/pleurs-6.png')
source(S, ['Santé.fr, « Calmer les pleurs de bébé », information de Santé publique France (1000 premiers jours), publié le 03/06/2025.', 'Qui prend le relais ? Dans Gloups, toute la famille voit le dernier repas, la dernière couche et le dernier dodo.'], 7, N, f'{O}/pleurs-7.png')
