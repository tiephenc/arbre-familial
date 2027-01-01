// ===================== La carte change d'allure avec l'époque =====================
// Un style par époque : couleurs, texture, limites (provinces, départements, régions) et routes du temps
const CSTYLE = {
  rois: { mer: '#cdbf98', cote: ['#b9a87a', '#c2b388', '#c9ba91'], terre: '#efe2bd', trait: '#7a5c33', eau: '#a68f5e', encre: '#5b4020', fleche: '#8d2f1c', grain: .16, noms: 'prov', rose: 1 },
  lumieres: { mer: '#bcd3cf', cote: ['#8fb3ad', '#a3c2bc', '#b0cbc6'], terre: '#f3ead0', trait: '#6e6a4c', eau: '#6fa1a5', encre: '#4d4a30', fleche: '#a03a1e', grain: .1, noms: 'prov', rose: 1 },
  revolution: { mer: '#cfd8d6', cote: ['#a9b8b7', '#b9c6c4', '#c5d0ce'], terre: '#f6f0de', trait: '#5a5a55', eau: '#8ba6ad', dep: '#a59a7c', encre: '#46443a', fleche: '#1f4c94', grain: .08, noms: 'dep' },
  restauration: { mer: '#c9d6de', cote: ['#9fb3c1', '#b0c1cd', '#bdccd6'], terre: '#f7f0dc', trait: '#54564f', eau: '#7d9fb4', dep: '#ab9f80', encre: '#413f35', fleche: '#8a3b12', grain: .07, noms: 'dep', routes: ['#b3834f', 2, [7, 5]] },
  empire2: { mer: '#c4d8e0', cote: ['#95b3c1', '#a9c2ce', '#b8cdd7'], terre: '#f8f2de', trait: '#4c5450', eau: '#6f9db4', dep: '#a9a587', encre: '#3b3d35', fleche: '#7d2348', grain: .06, noms: 'dep', routes: ['#5a5148', 2, [9, 4]] },
  republique: { mer: '#a9d0dd', cote: ['#7fb3c6', '#93c1d1', '#9fc9d8'], terre: '#f7edc9', trait: '#47584e', eau: '#4c93b1', dep: '#b99f6a', encre: '#35402f', fleche: '#b0281c', grain: .05, noms: 'dep', routes: ['#3c3832', 2.4, [10, 4]] },
  guerres: { mer: '#b9c4c2', cote: ['#96a4a2', '#a5b2b0', '#afbbb9'], terre: '#e7e2d0', trait: '#454c46', eau: '#7b969c', dep: '#a8a48f', encre: '#363b34', fleche: '#7e2a1f', grain: .1, noms: 'dep', routes: ['#4b4a44', 2.4, [10, 4]] },
  moderne: { mer: '#b5dcec', cote: ['#8fc6dd', '#a2d1e4', '#acd7e8'], terre: '#fdfaea', trait: '#68776c', eau: '#5aa7c9', dep: '#c7c3a5', encre: '#4a4a3c', fleche: '#0b574f', grain: 0, noms: 'dep', routes: ['#e0872c', 3.6, null, '#fff'] },
  internet: { mer: '#d3e4ea', cote: ['#bcd5de', '#c6dbe3', '#cddfe6'], terre: '#fbfbf7', trait: '#7d8f87', eau: '#a3c8d6', dep: '#dcdfd6', encre: '#5a6963', fleche: '#0b574f', grain: 0, noms: 'reg' },
};
// Comment on se déplaçait : du contexte général, jamais un fait propre à une personne
const VOYAGE = {
  rois: 'Presque tout le monde allait à pied ou en charrette. Faire trente kilomètres prenait la journée.',
  lumieres: 'On marchait beaucoup. Ceux qui en avaient les moyens prenaient la diligence, et traverser la France demandait plusieurs jours.',
  revolution: 'On allait toujours à pied, à cheval ou en charrette. En 1790, les départements remplacent les provinces.',
  restauration: 'Les diligences allaient plus vite, et des bateaux à vapeur naviguaient sur les grands fleuves.',
  empire2: 'Le chemin de fer reliait peu à peu les grandes villes. À la campagne, on marchait encore.',
  republique: 'Le train arrivait jusque dans les campagnes, et la bicyclette faisait ses débuts.',
  guerres: 'On prenait le train ou l’autocar. Les guerres ont emmené beaucoup d’hommes loin de chez eux.',
  moderne: 'La voiture entrait dans les familles, et l’avion rapprochait les pays.',
  internet: 'Quelques heures suffisent pour traverser la France, et on se parle d’un bout à l’autre du monde.',
};
const REPERES = {
  prov: [['Bretagne', 48.25, -2.95], ['Anjou', 47.4, -.45], ['Poitou', 46.55, -.35], ['Normandie', 49.05, .1], ['Maine', 48.1, -.1], ['Touraine', 47.2, .75], ['Orléanais', 47.95, 1.7], ['Île-de-France', 48.6, 2.75], ['Picardie', 49.75, 2.75], ['Artois', 50.35, 2.35], ['Flandre', 50.75, 2.75], ['Hainaut', 50.25, 3.85], ['Champagne', 48.7, 4.4], ['Lorraine', 48.7, 6.3], ['Alsace', 48.3, 7.45], ['Bourgogne', 47.1, 4.4], ['Berry', 46.9, 2.1], ['Franche-Comté', 47.1, 6.2], ['Auvergne', 45.5, 3.1], ['Limousin', 45.7, 1.5], ['Guyenne', 44.6, 0], ['Gascogne', 43.8, -.1], ['Languedoc', 43.7, 2.6], ['Provence', 43.7, 6], ['Dauphiné', 45, 5.6], ['Saintonge', 45.6, -.7]],
  dep: [['Loire-Inférieure', 47.36, -1.75, 'Loire-Atlantique', 1946], ['Morbihan', 47.87, -2.85], ['Ille-et-Vilaine', 48.17, -1.65], ['Finistère', 48.25, -4.05], ['Côtes-du-Nord', 48.45, -2.85, 'Côtes-d’Armor', 1995], ['Vendée', 46.67, -1.4], ['Maine-et-Loire', 47.4, -.55], ['Mayenne', 48.15, -.65], ['Sarthe', 48, .2], ['Deux-Sèvres', 46.5, -.3], ['Vienne', 46.55, .45], ['Indre-et-Loire', 47.25, .7], ['Manche', 49, -1.3], ['Calvados', 49.1, -.35], ['Orne', 48.6, .1], ['Seine-Inférieure', 49.65, 1, 'Seine-Maritime', 1946], ['Eure', 49.1, 1], ['Eure-et-Loir', 48.4, 1.4], ['Loiret', 47.9, 2.35], ['Loir-et-Cher', 47.6, 1.4], ['Seine-et-Oise', 48.65, 1.95, 'Yvelines', 1970], ['Seine-et-Marne', 48.6, 2.95], ['Oise', 49.4, 2.45], ['Somme', 49.95, 2.3], ['Pas-de-Calais', 50.5, 2.3], ['Nord', 50.33, 3.4], ['Aisne', 49.55, 3.6], ['Ardennes', 49.6, 4.65], ['Marne', 48.95, 4.2], ['Aube', 48.3, 4.15], ['Yonne', 47.8, 3.6], ['Meuse', 49, 5.4], ['Vosges', 48.2, 6.4], ['Côte-d’Or', 47.4, 4.8], ['Nièvre', 47.1, 3.5], ['Cher', 47.05, 2.5], ['Indre', 46.8, 1.6], ['Creuse', 46.05, 2], ['Haute-Vienne', 45.85, 1.2], ['Charente', 45.7, .2], ['Dordogne', 45.1, .75], ['Gironde', 44.8, -.6], ['Landes', 44, -.75], ['Gers', 43.7, .45], ['Aveyron', 44.3, 2.6], ['Gard', 43.95, 4.2], ['Isère', 45.25, 5.6], ['Savoie', 45.5, 6.5, null, 1861], ['Var', 43.4, 6.2]],
  reg: [['Pays de la Loire', 47.45, -.75], ['Bretagne', 48.2, -2.95], ['Normandie', 49.05, .1], ['Hauts-de-France', 49.95, 2.85], ['Île-de-France', 48.62, 2.75], ['Centre-Val de Loire', 47.5, 1.6], ['Nouvelle-Aquitaine', 45.3, .3], ['Occitanie', 43.7, 2.1], ['Auvergne-Rhône-Alpes', 45.5, 4.4], ['Provence-Alpes-Côte d’Azur', 43.95, 6.1], ['Bourgogne-Franche-Comté', 47.2, 4.9], ['Grand Est', 48.7, 5.4]],
  villes: [['Paris', 48.857, 2.35], ['Nantes', 47.218, -1.553], ['Rennes', 48.11, -1.68], ['Lille', 50.63, 3.06], ['Londres', 51.507, -.12], ['Brest', 48.39, -4.49], ['Rouen', 49.44, 1.1], ['Tours', 47.39, .69], ['Angers', 47.47, -.55], ['Le Mans', 48, .2], ['Orléans', 47.9, 1.9], ['Bordeaux', 44.84, -.58], ['Lyon', 45.76, 4.83], ['Marseille', 43.3, 5.37], ['Toulouse', 43.6, 1.44], ['Strasbourg', 48.58, 7.75], ['Dijon', 47.32, 5.04], ['Reims', 49.26, 4.03], ['Amiens', 49.89, 2.3], ['Bruxelles', 50.85, 4.35], ['Vannes', 47.66, -2.76], ['Poitiers', 46.58, .34], ['La Rochelle', 46.16, -1.15], ['Alger', 36.75, 3.06], ['Madrid', 40.42, -3.7], ['Rome', 41.9, 12.5]],
  routes: [['Paris', 'Le Mans', 'Angers', 'Nantes'], ['Le Mans', 'Rennes', 'Brest'], ['Rennes', 'Nantes', 'La Rochelle', 'Bordeaux'], ['Nantes', 'Vannes', 'Brest'], ['Paris', 'Amiens', 'Lille', 'Bruxelles'], ['Paris', 'Reims', 'Strasbourg'], ['Paris', 'Rouen'], ['Paris', 'Orléans', 'Tours', 'Poitiers', 'Bordeaux', 'Toulouse'], ['Paris', 'Dijon', 'Lyon', 'Marseille'], ['Tours', 'Angers']],
  // les pays ont changé de nom ou de forme
  pays: { 'Royaume-Uni': [['Angleterre', 0]], Allemagne: [['Pays allemands', 0], ['Allemagne', 1871]], Belgique: [['Pays-Bas du Sud', 0], ['Belgique', 1831]], Italie: [['États italiens', 0], ['Italie', 1861]], 'Algérie': [['Régence d’Alger', 0], ['Algérie', 1839]], Tunisie: [['Tunis', 0], ['Tunisie', 1881]], Luxembourg: [], Andorre: [] },
};
// Petits dessins des moyens de transport, sur une grille de 24
const VEHICULE = {
  charrette: 'M2 9h13l-1 6H4zM15 12l7-3M9 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', diligence: 'M4 6h11l3 5v5H4zM8 6v5h7M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  train: 'M3 12h11V5h6v12H3zM6 12V7M5 7h2M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', voiture: 'M3 16v-4l3-1 2-4h7l3 4 3 1v4zM8 11h9M7 18.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 18.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  bateau: 'M3 15h18l-3 5H6zM12 15V3l7 9h-7M12 5l-6 7h6', avion: 'M12 2v20M12 9l9 5M12 9l-9 5M12 19l4 2.500M12 19l-4 2.500',
};
const vehicule = (e, km) => km > 900 ? (e >= 7 ? 'avion' : 'bateau') : e >= 7 ? 'voiture' : e >= 5 && km > 40 ? 'train' : e >= 1 && km > 90 ? 'diligence' : 'charrette';
// Petits décors posés sur la carte [dessin, latitude, longitude] : ils donnent le ton de l'époque
const DESSIN = {
  voilier: 'M3 17h18l-3 4H6zM12 17V2M12 3c5 2 6 7 5 11h-5M12 5c-4 2-6 5-6 9h6', vapeur: 'M2 15h20l-3 5H5zM6 15v-4h10v4M9 11V6h3v5M10 4c1-2 3-1 4-2', moulin: 'M9 21l1-10h4l1 10zM12 9L5 3M12 9l7-6M12 9l7 6M12 9l-7 6', chateau: 'M3 21V9h4v4h10V9h4v12zM3 9l2-5 2 5M17 9l2-5 2 5M10 21v-4h4v4',
  ballon: 'M12 2a7 7 0 0 1 7 7c0 4-4 6-5 8h-4c-1-2-5-4-5-8a7 7 0 0 1 7-7zM12 2c-3 3-3 11-1 15M12 2c3 3 3 11 1 15M10 19h4v3h-4z', clocher: 'M4 21v-7h9v7zM13 21V9h6v12zM13 9l3-7 3 7M15 12h2', train: 'M3 12h11V5h6v12H3zM6 12V7M5 7h2M7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 4c0-2 2-1 3-3', eiffel: 'M5 22c4-5 6-11 7-21 1 10 3 16 7 21M8 16h8M9.500 10h5M9 22c1-4 5-4 6 0',
  avion: 'M2 13l20-7-5 7 2 6-5-4-5 5-1-5zM8 15l9-9', eolienne: 'M12 10v12M12 10V2M12 10l7 4M12 10l-7 4M12 11.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z', velo: 'M6 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM18 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM6 16l4-7h6l2 7M10 9l4 7H6M16 9l1-3h2', camion: 'M2 17V7h11v10zM13 10h5l4 4v3h-9M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};
const DECOR = {
  rois: [['voilier', 46.5, -3.7], ['chateau', 47.5, 1.3], ['moulin', 48.6, -.6], ['voilier', 50, -1.8]], lumieres: [['voilier', 46.6, -3.6], ['ballon', 47.7, 3.2], ['moulin', 48.5, -.7], ['voilier', 50, -2]], revolution: [['voilier', 46.5, -3.7], ['moulin', 48.5, -.6], ['clocher', 47.5, 2.8], ['voilier', 50, -1.8]], restauration: [['vapeur', 46.5, -3.7], ['moulin', 48.5, -.6], ['ballon', 47.5, 3], ['voilier', 50, -1.8]],
  empire2: [['vapeur', 46.5, -3.7], ['train', 47.9, .6], ['clocher', 47, 2.8], ['voilier', 50, -1.8]], republique: [['vapeur', 46.5, -3.7], ['eiffel', 48.2, 3.4], ['velo', 48.4, -.5], ['vapeur', 50, -1.8]], guerres: [['vapeur', 46.5, -3.7], ['train', 48.4, -.3], ['camion', 47.6, 3.2], ['vapeur', 50, -1.8]], moderne: [['voilier', 46.5, -3.7], ['avion', 48.9, -2.8], ['eiffel', 48.2, 3.4], ['camion', 47.2, .8]], internet: [['voilier', 46.5, -3.7], ['eolienne', 48.3, -.4], ['eiffel', 47.6, 3.4], ['avion', 50, -1.9]],
};
