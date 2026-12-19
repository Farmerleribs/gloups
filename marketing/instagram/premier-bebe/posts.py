import sys; sys.path.insert(0, '/home/claude/carrousel')
from car import *
O = '/home/claude/carrousel/out'; os.makedirs(O, exist_ok=True)

# ---- 1. Il a encore faim ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il a', False), ('encore', True)], [('faim ?!', False)]], 'Oui. Et c\'est (très) normal.', N, f'{O}/faim-1.png')
slide(S, 1, '8 à 12 tétées\npar 24 heures.', 'C\'est la moyenne au démarrage de l\'allaitement. Oui, nuit comprise.', 'Non, il ne vous fait pas une blague.', 2, N, f'{O}/faim-2.png')
slide(S, 2, 'Les premiers jours,\nil ne réclame pas.', 'Il ne donne pas vraiment de signal de faim. Guettez plutôt l\'éveil : il cligne des yeux, bouge les mains, la langue ou la bouche, s\'agite à peine.', 'Pas de sonnette. À vous de guetter.', 3, N, f'{O}/faim-3.png')
slide(S, 3, 'Moins de 5 min :\ntrop court.', 'Plus de 30 à 45 minutes : trop long. Entre les deux, tout dépend du débit de lait : 5 minutes pour un bébé goulu, 30 à 40 pour un autre.', 'Les deux sont normaux. Si, si.', 4, N, f'{O}/faim-4.png')
slide(S, 4, 'Le vrai indicateur :\nla prise de poids.', 'C\'est le critère le plus significatif d\'un allaitement efficace. En moyenne, 25 à 30 g par jour au début.', 'Pas la durée des tétées. Pas le nombre de pleurs.', 5, N, f'{O}/faim-5.png')
slide(S, 5, 'Vers 4 mois,\nles nuits s\'allongent.', 'L\'intervalle le plus long entre deux tétées augmente, surtout la nuit. D\'ici là, les tétées de nuit entretiennent la production de lait.', 'Tenez bon. Il y a une date.', 6, N, f'{O}/faim-6.png')
source(S, ['Santé.fr, « Rythme des tétées », contenu mpedia (Association Française de Pédiatrie Ambulatoire), publié le 11/12/2025.', 'Santé.fr, « Entre 0 et 4 mois, quels sont les besoins alimentaires de mon bébé ? », mpedia (AFPA).', 'Combien de tétées depuis ce matin ? Dans Gloups, un tap et c\'est compté, pour toute la famille.'], 7, N, f'{O}/faim-7.png')

# ---- 2. Au biberon ----
S = 'Premier bébé'; N = 6
cover(S, [[('Au biberon :', False)], [('les', False), ('repères', True)]], 'Pour arrêter de compter les ml à 3 h du matin.', N, f'{O}/bib-1.png')
slide(S, None, 'Les repères, mois\npar mois.', 'Des moyennes : le nombre et la quantité varient d\'un bébé à l\'autre, et d\'un jour à l\'autre.', None, 2, N, f'{O}/bib-2.png', mas=False,
      extra=card([('1 mois', '6 biberons de 120 ml'), ('2 mois', '5 biberons de 150 ml'), ('3 mois', '4 biberons de 180 ml'), ('4 mois', '4 biberons de 210 ml')]))
slide(S, 1, 'Le calcul\ndes pédiatres.', 'Par jour : un dixième de son poids, plus 200 à 250 g de lait. Pour un bébé de 4 kg : 400 + 200 à 250, soit 600 à 650 g par jour.', 'Et s\'il laisse 20 ml ? On ne le force jamais.', 3, N, f'{O}/bib-3.png')
slide(S, 2, '25 à 30 g par jour,\npuis 20 g.', 'C\'est la prise de poids moyenne au début, puis jusqu\'à 4 mois. Ce sont les courbes de croissance qui disent si l\'alimentation est adaptée.', 'Pas le biberon fini.', 4, N, f'{O}/bib-4.png')
slide(S, 3, 'Une pesée\npar semaine suffit.', 'Pas besoin de le peser tous les jours : une fois par semaine pendant les premiers mois.', 'Oui, même si la balance est juste là.', 5, N, f'{O}/bib-5.png')
source(S, ['Santé.fr, « Entre 0 et 4 mois, quels sont les besoins alimentaires de mon bébé ? », contenu mpedia (Association Française de Pédiatrie Ambulatoire).', 'Biberons et pesées notés dans Gloups : la courbe de poids se trace toute seule.'], 6, N, f'{O}/bib-6.png')

# ---- 3. Les pleurs ----
S = 'Premier bébé'; N = 7
cover(S, [[('Il pleure.', False)], [('Beaucoup.', True)]], 'Ce que les pédiatres savent, et que personne ne vous dit.', N, f'{O}/pleurs-1.png')
slide(S, 1, '2 à 3 h par jour.\nPic vers 6 semaines.', 'Un bébé en bonne santé peut pleurer jusqu\'à 2 à 3 heures chaque jour. Le pic arrive autour de 6 semaines, puis les pleurs diminuent.', 'Un pic, ça redescend.', 2, N, f'{O}/pleurs-2.png')
slide(S, 2, 'Le laisser pleurer\npour qu\'il se calme ?', 'C\'est une idée fausse. Mieux vaut répondre vite et calmement : réagir dès le début des pleurs facilite l\'apaisement.', 'Non, vous ne le rendez pas capricieux.', 3, N, f'{O}/pleurs-3.png')
slide(S, 3, 'La position\nde l\'avant-bras.', 'À plat ventre sur votre avant-bras, son dos contre votre ventre, sa tête au creux du coude, votre main entre ses jambes. Utile quand il a mal au ventre.', None, 4, N, f'{O}/pleurs-4.png')
slide(S, 4, 'Pourquoi c\'est\npire le soir ?', 'Les tensions de la journée s\'accumulent, la lumière baisse, et les parents sont à leur maximum de fatigue.', 'Le combo du soir. Vous n\'y êtes pour rien.', 5, N, f'{O}/pleurs-5.png')
slide(S, 5, 'Les indices\npeu connus.', 'Nuque moite : il a trop chaud. Bouche ouverte en permanence : nez bouché. Pleurs plus stridents, fièvre, ventre tendu, refus de manger : appelez le médecin, ou le 15 si c\'est inquiétant.', None, 6, N, f'{O}/pleurs-6.png')
source(S, ['Santé.fr, « Calmer les pleurs de bébé », Santé publique France (1000 premiers jours), publié le 03/06/2025.', 'Santé.fr, « Pleurs du bébé », service public d\'information en santé.', 'Qui prend le relais ? Dans Gloups, toute la famille voit le dernier repas, la dernière couche et le dernier dodo.'], 7, N, f'{O}/pleurs-7.png')
