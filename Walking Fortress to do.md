**Prochaines etpaes**


**High priority :**

\- balance difficulté (en cours)

\- optimisation performance (en cours)

\- revoir logique entre les biomes

\- augmenter la taille d'affichage des crit

\- l'upgrade d'hdv fait automatiquement avoir 2 etoiles

\- Ajouter un menu sur la page carte en bas (en cours) : 
    - bouton boutique
    - bouton "?" pour comment jouer (a mettre dans le menu de pause)

\- Mode difficile : 
    - Ajouter le meilleur score obtenu
    - Système de bonus / boost (ex: degats troupes + 10%) a chaque boss ?



**Medium priority :**

\- add 5nv de capacité

\- add une troupe ou batiments qui fait bcp de crit

\- Add un système de réparation des bat avec du scrap ou de réaparition de troupe avec du crystal PENDANT les vagues

\- modif projectile en fonction du niveau de troupes et batiments

\- Add evenement selon les terrain

\- add stats de fin de partie (classement des troupes et batiments qui ont fais le plus de dmg)

\- add statistique :
    - Dégats infligé (total)
    - Nombre de mort (total)
    - Troupe pref (qui a fait le plus degat)
    - Bat pref (//)
    - Nombre de vagues passé
    - Nombre de monstres tués
    - Nombres de troupes perdues

\- Add nouveau monstre et mécanique

\- Add skin obtenable via succes ou niveaux

\- nouveau boss type sorciere qui fait spawn plein d'unité faible

\- le rempart devient un nouvel element du jeu qui se tient devant chaque build et non plus un build a part entière

**Low priority :**

\- Faire un tuto pour le nv 1

\- add un timer

\- ajouter musique et sons

\- ajouter des succes + google play

\- optimiser le code

\- faire la version en anglais





**Caractéristiques :**

Max troupes : 20

Max bat : 7

Max lv troupes : 30

Max lv bat : 30



|Nv forteresse|Nv max troupes|Nv max bat|Nb max troupes|Nb max bat|
|-|-|-|-|-|
|1|6|6|4|3|
|2|12|12|8|4|
|3|18|18|12|5|
|4|24|24|16|6|
|5|30|30|20|7|




**Visuels en fonction des niveaux**

|Nv forteresse / visuel|Nv troupes / visuel|Nv bat / visuel|
|-|-|-|
|1 / actuel|1-6 / actuel|1-6 / actuel (sauf le rempart devient couleur bois)|
|2 / actuel|7-12 / ajoute un motif couleur cuivre sur le casque |7-12 / ajoute des motif couleur cuivre (sauf sur le rempart qui devient couleur pierre)|
|3 / actuel|13-18 / les armes (lance et arbalètes) deviennent couleur cuivre|13-18 / le canon et le lance huile grossissent un peu, des motif cuivré apparraissent sur le rempart|
|4 / Ajoute 2 cheminées|19-24 / Les armes et les motifs sur le casques deviennent couleur or|19-24 / les motifs cuivré deviennent couleur or|
|5 / Ajoute 2 roues dentés à l'avant|25-30 / ajoute des capes (jaune pour les recolteur, verte pour les arbaletiers, bleu pour les lanicers)|25-30 / tout les batiments prennent un aspect renforcé|





|Paramètre |	Où le modifier|
|Monstres autorisés par région |	spawnWeights|
|Probabilité de chaque monstre |	Valeur dans spawnWeights|
|Exception sur un niveau précis |	levelSpawnOverrides|
|Nombre de monstres par vague |	const n|
|Cadence d'apparition |	const interval|
|Niveau des monstres |	monsterLevel()|
|Apparition du boss |	if (wave === L.WAVES)|




Fichier	Responsabilité
balance.js	Paramètres, coûts, multiplicateurs et niveaux
game.js	Capacité équipée, améliorations et sauvegarde
battle.js	Activation, durée, recharge et effets
building.js	Application du bonus de cadence
troop.js	Identification des ressources livrées
fortress-draw.js	Animations du canon et de la fumée
renderer.js	Transmission des effets visuels
screens.js	Menu des capacités sur la Carte
main.js	Bouton d'activation et ciblage du bombardement


