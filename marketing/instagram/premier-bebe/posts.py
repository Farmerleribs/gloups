import sys; sys.path.insert(0, '/home/claude/carrousel')
from car import *
O = '/home/claude/carrousel/out'; os.makedirs(O, exist_ok=True)

# ---- 1. Il a encore faim ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il a', False), ('encore', True)], [('faim ?!', False)]], 'Oui. Et c\'est tout à fait normal.', N, f'{O}/faim-1.png')
slide(S, 1, '8 à 12 tétées\npar 24 heures.', 'C\'est la moyenne au démarrage de l\'allaitement. Et oui, la nuit compte aussi.', 'Non, il ne vous fait pas une blague.', 2, N, f'{O}/faim-2.png')
slide(S, 2, 'Les premiers jours,\nil ne réclame pas.', 'Il ne montre pas vraiment qu\'il a faim. Guettez plutôt son réveil : il cligne des yeux, bouge les mains, remue la langue ou la bouche, s\'agite un tout petit peu.', 'Il n\'a pas encore trouvé la sonnette.', 3, N, f'{O}/faim-3.png')
slide(S, 3, 'Moins de 5 minutes ?\nC\'est trop court.', 'Au-delà de 30 à 45 minutes, c\'est trop long. Entre les deux, tout dépend du débit de lait : certains bébés ont fini en 5 minutes, d\'autres prennent 30 à 40 minutes.', 'Goulu ou gourmet, les deux sont normaux.', 4, N, f'{O}/faim-4.png')
slide(S, 4, 'Ce qui compte :\nla prise de poids.', 'C\'est le meilleur signe que l\'allaitement fonctionne. En moyenne, il prend 25 à 30 g par jour au début.', 'Ni le chronomètre, ni le nombre de pleurs.', 5, N, f'{O}/faim-5.png')
slide(S, 5, 'Vers 4 mois,\nles nuits s\'allongent.', 'L\'intervalle le plus long entre deux tétées augmente, surtout la nuit. D\'ici là, les tétées de nuit aident à entretenir la production de lait.', 'Tenez bon, il y a une date de fin (à peu près).', 6, N, f'{O}/faim-6.png')
source(S, ['Santé.fr, « Rythme des tétées », contenu mpedia (Association Française de Pédiatrie Ambulatoire), publié le 11/12/2025.', 'Santé.fr, « Entre 0 et 4 mois, quels sont les besoins alimentaires de mon bébé ? », mpedia (AFPA).', 'Combien de tétées depuis ce matin ? Dans Gloups, un tap suffit, et toute la famille voit le compte.'], 7, N, f'{O}/faim-7.png')

# ---- 2. Au biberon ----
S = 'Premier bébé'; N = 6
cover(S, [[('Au biberon :', False)], [('les', False), ('repères', True)]], 'Pour arrêter de compter les millilitres à 3 h du matin.', N, f'{O}/bib-1.png')
slide(S, None, 'Les repères, mois\npar mois.', 'Ce sont des moyennes : le nombre et la quantité changent d\'un bébé à l\'autre, et d\'un jour à l\'autre.', None, 2, N, f'{O}/bib-2.png', mas=False,
      extra=card([('1 mois', '6 biberons de 120 ml'), ('2 mois', '5 biberons de 150 ml'), ('3 mois', '4 biberons de 180 ml'), ('4 mois', '4 biberons de 210 ml')]))
slide(S, 1, 'La formule magique\ndes pédiatres.', 'Par jour, il lui faut environ un dixième de son poids, plus 200 à 250 g de lait. Pour un bébé de 4 kg, ça fait 600 à 650 g par jour.', 'Il laisse 20 ml ? On ne le force jamais à finir.', 3, N, f'{O}/bib-3.png')
slide(S, 2, 'Il prend 25 à 30 g\npar jour au début.', 'Puis environ 20 g par jour jusqu\'à 4 mois. Ce sont les courbes de croissance qui disent si son alimentation lui convient.', 'Ce n\'est pas le biberon terminé qui compte.', 4, N, f'{O}/bib-4.png')
slide(S, 3, 'Une pesée\npar semaine suffit.', 'Inutile de le peser tous les jours : une fois par semaine pendant les premiers mois, c\'est très bien.', 'Oui, même si la balance est juste là.', 5, N, f'{O}/bib-5.png')
source(S, ['Santé.fr, « Entre 0 et 4 mois, quels sont les besoins alimentaires de mon bébé ? », contenu mpedia (Association Française de Pédiatrie Ambulatoire).', 'Notez les biberons et les pesées dans Gloups : la courbe de poids se dessine toute seule.'], 6, N, f'{O}/bib-6.png')

# ---- 3. Les pleurs ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il pleure.', False)], [('Beaucoup.', True)]], 'Ce que les pédiatres savent, et que personne ne vous dit.', N, f'{O}/pleurs-1.png')
slide(S, 1, 'Il peut pleurer\n2 à 3 heures par jour.', 'Même en pleine forme. Les pleurs atteignent un pic vers 6 semaines, puis ils diminuent.', 'Bonne nouvelle : après le pic, ça redescend.', 2, N, f'{O}/pleurs-2.png')
slide(S, 2, 'Le laisser pleurer\npour qu\'il se calme ?', 'C\'est une idée reçue. Mieux vaut répondre vite et calmement : plus on réagit tôt, plus il s\'apaise facilement.', 'Non, vos bras ne vont pas le rendre capricieux.', 3, N, f'{O}/pleurs-3.png')
slide(S, 3, 'La position qui soulage\nles maux de ventre.', 'Allongez-le à plat ventre sur votre avant-bras : son dos contre votre ventre, sa tête au creux de votre coude, votre main entre ses jambes.', 'La version bébé du léopard sur sa branche.', 4, N, f'{O}/pleurs-4.png')
slide(S, 4, 'Pourquoi c\'est toujours\npire le soir ?', 'Les tensions de la journée s\'accumulent, la lumière baisse, et c\'est l\'heure où les parents sont le plus fatigués.', 'Il est épuisé, vous aussi. Vous n\'y êtes pour rien.', 5, N, f'{O}/pleurs-5.png')
slide(S, 5, 'Les petits indices\nqu\'on ne vous dit pas.', 'Sa nuque est moite ? Il a sûrement trop chaud. Il garde la bouche ouverte en permanence ? Son nez est peut-être bouché. Des pleurs plus aigus que d\'habitude, avec de la fièvre ou un ventre tendu : appelez le médecin.', None, 6, N, f'{O}/pleurs-6.png')
source(S, ['Santé.fr, « Calmer les pleurs de bébé », Santé publique France (1000 premiers jours), publié le 03/06/2025.', 'Santé.fr, « Pleurs du bébé », service public d\'information en santé.', 'Qui prend le relais ? Dans Gloups, toute la famille voit le dernier repas, la dernière couche et la dernière sieste.'], 7, N, f'{O}/pleurs-7.png')
