import type { Data } from '../core/schema'
export const PHRASES = [
  'Commence par ce qui compte le plus. Le reste suivra.',
  'Une prière à l’heure change la forme de toute la journée.',
  'Un jour difficile n’annule pas les jours réussis.',
  'Ton temps est ta richesse la plus rare. Choisis où il va.',
  'Un petit pas fait aujourd’hui vaut mieux qu’un grand plan pour demain.',
  'Ta santé est une responsabilité, pas une option.',
  'Ta famille se souviendra de ta présence, pas de ton programme.',
  'La régularité construit ce que la motivation promet.',
  'Fais simple, fais-le maintenant.',
  'Respecter un engagement envers toi-même, c’est apprendre à être fiable.',
  'Un peu chaque jour, et l’année fait le reste.',
  'Repartir est une force. Recommence par une seule action.',
  'Ton entreprise grandit avec le travail que personne ne voit.',
  'Le calme aussi se travaille : pose le téléphone et respire.',
]
type G = Partial<Data<'goals'>> & Pick<Data<'goals'>, 'title' | 'category'>
export const GOALS: G[] = [
  { title: 'Accomplir mes cinq prières chaque jour', category: 'deen', auto: 'prieres', target_value: 100, start_value: 0, unit: '%', why: 'Ma relation avec Allah passe en premier.' },
  { title: 'Me lever régulièrement pour le Fajr', category: 'deen', auto: 'fajr', target_value: 90, start_value: 0, unit: '%' },
  { title: 'Mémoriser de nouveaux Hizb', category: 'deen', auto: 'hizb', start_value: 0, unit: 'Hizb' },
  { title: 'Réviser le Coran chaque semaine', category: 'deen', kind: 'qualitatif' },
  { title: 'Avancer dans Mon Parcours', category: 'personnel', kind: 'qualitatif' },
  { title: 'Atteindre un poids sain', category: 'corps', auto: 'poids', unit: 'kg', notes: 'À un rythme réaliste, sans forcer.' },
  { title: 'Suivre ma rééducation', category: 'corps', kind: 'qualitatif', notes: 'Avec un professionnel de santé.' },
  { title: 'Construire un physique athlétique', category: 'corps', kind: 'qualitatif' },
  { title: 'Être prêt pour une préparation progressive au triathlon', category: 'corps', kind: 'qualitatif', notes: 'Après autorisation médicale.' },
  { title: 'Développer mon activité', category: 'business', auto: 'ventes', start_value: 0, unit: 'ventes', notes: 'Fixe toi-même la cible de ventes.' },
  { title: 'Lancer un second projet', category: 'business', kind: 'qualitatif' },
  { title: 'Maîtriser mes dépenses', category: 'finances', kind: 'qualitatif' },
  { title: 'Déposer mon dossier militaire', category: 'admin', auto: 'dossier', target_value: 100, start_value: 0, unit: '%' },
  { title: 'Progresser en espagnol', category: 'apprentissage', auto: 'espagnol', start_value: 0, unit: 'h' },
  { title: 'Lire régulièrement', category: 'apprentissage', auto: 'livres', start_value: 0, target_value: 12, unit: 'livres' },
  { title: 'Gagner en confiance et mieux communiquer', category: 'personnel', kind: 'qualitatif' },
  { title: 'Passer plus de temps avec ma famille', category: 'famille', kind: 'qualitatif' },
  { title: 'Préparer financièrement un mariage', category: 'famille', kind: 'qualitatif' },
  { title: 'Voyager et profiter de la vie avec équilibre', category: 'personnel', kind: 'qualitatif' },
]
/** Coordonnées approximatives du centre-ville, suffisantes pour un calcul à la minute. */
export const CITIES: [string, number, number][] = [['Adrar', 27.8742, -0.2939], ['Alger', 36.7538, 3.0588], ['Annaba', 36.9, 7.7667], ['Batna', 35.556, 6.1744], ['Béchar', 31.6167, -2.2167], ['Béjaïa', 36.7509, 5.0567], ['Biskra', 34.85, 5.7333], ['Blida', 36.47, 2.8277], ['Chlef', 36.1653, 1.3345], ['Constantine', 36.365, 6.6147], ['Djelfa', 34.6728, 3.263], ['El Oued', 33.3683, 6.8674], ['Ghardaïa', 32.4909, 3.6735], ['Médéa', 36.2642, 2.7539], ['Mostaganem', 35.9311, 0.0892], ['Oran', 35.6971, -0.6308], ['Ouargla', 31.9493, 5.325], ['Sétif', 36.1911, 5.4137], ['Sidi Bel Abbès', 35.1899, -0.6309], ['Skikda', 36.8762, 6.9092], ['Tamanrasset', 22.785, 5.5228], ['Tiaret', 35.3711, 1.317], ['Tizi Ouzou', 36.7118, 4.0459], ['Tlemcen', 34.8783, -1.315]]
export const EXPENSE_CATEGORIES = ['Alimentation', 'Transport', 'Vêtements', 'Achats personnels', 'Loisirs', 'Abonnements', 'Famille', 'Santé', 'Sport', 'Voyage', 'Autre']
export const TRIGGERS = ['Solitude', 'Ennui', 'Stress', 'Réseaux sociaux', 'Nuit tardive', 'Habitudes', 'Fatigue']
/** Références vérifiées une par une sur sunnah.com le 22 décembre 2026. Aucun texte arabe n'est fourni : l'utilisateur peut ajouter le sien. */
export const ADHKAR: Pick<Data<'adhkar_items'>, 'category' | 'title' | 'target_count' | 'reference'>[] = [
  ...(['matin', 'soir'] as const).flatMap(category => [
    { category, title: 'Al-Ikhlas, Al-Falaq et An-Nas, trois fois', target_count: 3, reference: 'Sunan Abi Dawud 5082' },
    { category, title: 'Soubhan Allah wa bihamdihi', target_count: 100, reference: 'Sahih Muslim 2692' }]),
  { category: 'priere', title: 'Soubhan Allah', target_count: 33, reference: 'Sahih Muslim 597a' },
  { category: 'priere', title: 'Al-hamdou lillah', target_count: 33, reference: 'Sahih Muslim 597a' },
  { category: 'priere', title: 'Allahou akbar', target_count: 33, reference: 'Sahih Muslim 597a' },
  { category: 'priere', title: 'La ilaha illa Allah, wahdahou la charika lah… (pour compléter cent)', target_count: 1, reference: 'Sahih Muslim 597a' },
  { category: 'coucher', title: 'Ayat al-Koursi (sourate Al-Baqarah)', target_count: 1, reference: 'Sahih al-Bukhari 5010' },
  { category: 'coucher', title: 'Soubhan Allah', target_count: 33, reference: 'Sahih al-Bukhari 5362' },
  { category: 'coucher', title: 'Al-hamdou lillah', target_count: 33, reference: 'Sahih al-Bukhari 5362' },
  { category: 'coucher', title: 'Allahou akbar', target_count: 34, reference: 'Sahih al-Bukhari 5362' },
]
