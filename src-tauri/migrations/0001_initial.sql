-- Fichier généré par `npm run gen`. Montants en centimes de dinar. Les colonnes sensibles sont chiffrées dans `sealed`.
-- Les liens sont documentés par REFERENCES ; la suppression est logique (deleted = 1), donc un parent existe toujours.

-- Profil | chiffré (clé du coffre) : display_name, birth_date, height_cm, start_weight, target_weight_min, target_weight_max, knee_side, fitness_level, training_days, target_calories, target_protein, target_carbs, target_fat, target_water
CREATE TABLE "profile" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Réglages
CREATE TABLE "settings" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "timezone" TEXT NOT NULL,
  "currency" TEXT NOT NULL,
  "week_start" INTEGER NOT NULL,
  "target_year" INTEGER NOT NULL,
  "start_date" TEXT NOT NULL,
  "theme" TEXT NOT NULL CHECK ("theme" IN ('nuit','jour')),
  "dashboard_order" TEXT,
  "dashboard_hidden" TEXT,
  "spanish_weekly_min" INTEGER NOT NULL,
  "quran_daily_pages" REAL NOT NULL,
  "quran_target_hizb" INTEGER NOT NULL,
  "screen_goal_min" INTEGER,
  "training_weekly" INTEGER NOT NULL
);

-- Calcul des prières
CREATE TABLE "prayer_settings" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "city" TEXT NOT NULL,
  "lat" REAL NOT NULL,
  "lng" REAL NOT NULL,
  "method" TEXT NOT NULL,
  "fajr_angle" REAL,
  "isha_angle" REAL,
  "asr" TEXT NOT NULL CHECK ("asr" IN ('standard','hanafi')),
  "adj_fajr" INTEGER NOT NULL,
  "adj_dhuhr" INTEGER NOT NULL,
  "adj_asr" INTEGER NOT NULL,
  "adj_maghrib" INTEGER NOT NULL,
  "adj_isha" INTEGER NOT NULL,
  "hijri_offset" INTEGER NOT NULL,
  "riwaya" TEXT NOT NULL CHECK ("riwaya" IN ('warsh','hafs'))
);

-- Objectifs | chiffré (clé du coffre) : title, kind, why, start_date, deadline, start_value, target_value, current_value, unit, auto, self_progress, weekly_action, notes
CREATE TABLE "goals" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "status" TEXT NOT NULL CHECK ("status" IN ('actif','atteint','pause','non_atteint','abandonne')),
  "category" TEXT NOT NULL CHECK ("category" IN ('deen','corps','business','finances','apprentissage','admin','famille','personnel')),
  "position" INTEGER NOT NULL
);
CREATE INDEX "ix_goals_position" ON "goals" ("position");

-- Étapes | chiffré (clé du coffre) : title, due, done, done_at, notes
CREATE TABLE "milestones" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "scope" TEXT NOT NULL CHECK ("scope" IN ('objectif','projet','mariage')),
  "owner_id" TEXT
);
CREATE INDEX "ix_milestones_owner_id" ON "milestones" ("owner_id");
CREATE INDEX "ix_milestones_scope" ON "milestones" ("scope");

-- Tâches
CREATE TABLE "tasks" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "date" TEXT,
  "start_time" TEXT,
  "duration_min" INTEGER,
  "category" TEXT NOT NULL CHECK ("category" IN ('deen','corps','business','finances','apprentissage','admin','famille','personnel')),
  "priority" TEXT NOT NULL CHECK ("priority" IN ('1','2','3')),
  "is_top" INTEGER NOT NULL CHECK ("is_top" IN (0,1)),
  "status" TEXT NOT NULL CHECK ("status" IN ('a_faire','fait','manque','abandonnee')),
  "done_at" TEXT,
  "missed_reason" TEXT,
  "goal_id" TEXT REFERENCES "goals"(id),
  "business_id" TEXT REFERENCES "businesses"(id),
  "template_id" TEXT REFERENCES "task_templates"(id),
  "position" INTEGER NOT NULL,
  "notes" TEXT
);
CREATE INDEX "ix_tasks_date" ON "tasks" ("date");
CREATE INDEX "ix_tasks_goal_id" ON "tasks" ("goal_id");
CREATE INDEX "ix_tasks_business_id" ON "tasks" ("business_id");
CREATE INDEX "ix_tasks_template_id" ON "tasks" ("template_id");

-- Tâches répétées
CREATE TABLE "task_templates" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "weekdays" TEXT,
  "start_time" TEXT,
  "duration_min" INTEGER,
  "category" TEXT NOT NULL CHECK ("category" IN ('deen','corps','business','finances','apprentissage','admin','famille','personnel')),
  "goal_id" TEXT REFERENCES "goals"(id),
  "active" INTEGER NOT NULL CHECK ("active" IN (0,1))
);

-- Routines
CREATE TABLE "routines" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('matin','soir','coucher','travail','weekend')),
  "active" INTEGER NOT NULL CHECK ("active" IN (0,1))
);

-- Étapes de routine
CREATE TABLE "routine_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "routine_id" TEXT NOT NULL REFERENCES "routines"(id),
  "title" TEXT NOT NULL,
  "duration_min" INTEGER,
  "position" INTEGER NOT NULL
);
CREATE INDEX "ix_routine_items_routine_id" ON "routine_items" ("routine_id");

-- Suivi des routines
CREATE TABLE "routine_checks" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "routine_id" TEXT NOT NULL REFERENCES "routines"(id),
  "item_id" TEXT NOT NULL REFERENCES "routine_items"(id),
  "done" INTEGER NOT NULL CHECK ("done" IN (0,1))
);
CREATE INDEX "ix_routine_checks_date" ON "routine_checks" ("date");
CREATE INDEX "ix_routine_checks_routine_id" ON "routine_checks" ("routine_id");

-- Plans de semaine | chiffré (clé du coffre) : top, deen, training, business, learning, admin, personal, went_well, obstacles, adjust
CREATE TABLE "weekly_plans" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "week" TEXT NOT NULL
);
CREATE INDEX "ix_weekly_plans_week" ON "weekly_plans" ("week");

-- Bilans du jour | chiffré (clé du coffre) : energy, missed, reason, next_action, victory, deen_note
CREATE TABLE "daily_reviews" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_daily_reviews_date" ON "daily_reviews" ("date");

-- Engagements | chiffré (clé du coffre) : title, why, until, restart_plan
CREATE TABLE "commitments" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "status" TEXT NOT NULL CHECK ("status" IN ('tenu','accompli','a_reprendre','arrete'))
);

-- Petites victoires | chiffré (clé du coffre) : title, notes
CREATE TABLE "victories" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_victories_date" ON "victories" ("date");

-- Prières
CREATE TABLE "prayer_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "prayer" TEXT NOT NULL CHECK ("prayer" IN ('fajr','dhuhr','asr','maghrib','isha')),
  "status" TEXT NOT NULL CHECK ("status" IN ('non_faite','a_lheure','en_retard','manquee')),
  "note" TEXT
);
CREATE INDEX "ix_prayer_records_date" ON "prayer_records" ("date");

-- Mémorisation
CREATE TABLE "quran_memorization" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "surah" INTEGER NOT NULL,
  "ayah_from" INTEGER NOT NULL,
  "ayah_to" INTEGER NOT NULL,
  "riwaya" TEXT NOT NULL,
  "status" TEXT NOT NULL CHECK ("status" IN ('commence','en_cours','memorise','a_revoir','solide')),
  "duration_min" INTEGER,
  "difficulty" TEXT CHECK ("difficulty" IN ('1','2','3','4','5')),
  "confidence" INTEGER,
  "memorized_on" TEXT,
  "revision_mode" TEXT NOT NULL CHECK ("revision_mode" IN ('auto','quotidienne','hebdo','mensuelle')),
  "due_date" TEXT,
  "interval_days" INTEGER,
  "ease" REAL,
  "reps" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_quran_memorization_date" ON "quran_memorization" ("date");
CREATE INDEX "ix_quran_memorization_due_date" ON "quran_memorization" ("due_date");
CREATE INDEX "ix_quran_memorization_surah" ON "quran_memorization" ("surah");

-- Révisions du Coran
CREATE TABLE "quran_revision" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "memorization_id" TEXT NOT NULL REFERENCES "quran_memorization"(id),
  "quality" TEXT NOT NULL CHECK ("quality" IN ('1','3','4','5')),
  "duration_min" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_quran_revision_date" ON "quran_revision" ("date");
CREATE INDEX "ix_quran_revision_memorization_id" ON "quran_revision" ("memorization_id");

-- Tests de mémorisation
CREATE TABLE "quran_tests" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "memorization_id" TEXT NOT NULL REFERENCES "quran_memorization"(id),
  "mistakes" INTEGER NOT NULL,
  "result" TEXT NOT NULL CHECK ("result" IN ('reussi','hesitant','a_revoir')),
  "notes" TEXT
);
CREATE INDEX "ix_quran_tests_date" ON "quran_tests" ("date");

-- Mes adhkar
CREATE TABLE "adhkar_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "category" TEXT NOT NULL CHECK ("category" IN ('matin','soir','priere','coucher')),
  "title" TEXT NOT NULL,
  "body" TEXT,
  "reference" TEXT,
  "target_count" INTEGER NOT NULL,
  "position" INTEGER NOT NULL,
  "active" INTEGER NOT NULL CHECK ("active" IN (0,1))
);
CREATE INDEX "ix_adhkar_items_category" ON "adhkar_items" ("category");

-- Suivi des adhkar
CREATE TABLE "adhkar_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "item_id" TEXT NOT NULL REFERENCES "adhkar_items"(id),
  "category" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  "done" INTEGER NOT NULL CHECK ("done" IN (0,1))
);
CREATE INDEX "ix_adhkar_records_date" ON "adhkar_records" ("date");

-- Jeûnes
CREATE TABLE "fasting_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('ramadan','lundi','jeudi','blancs','rattrapage','volontaire')),
  "status" TEXT NOT NULL CHECK ("status" IN ('prevu','jeune','non_jeune')),
  "notes" TEXT
);
CREATE INDEX "ix_fasting_records_date" ON "fasting_records" ("date");

-- Objectifs de jeûne
CREATE TABLE "fasting_goals" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "target_days" INTEGER NOT NULL,
  "start_date" TEXT NOT NULL,
  "end_date" TEXT NOT NULL
);

-- Mesures | chiffré (clé du coffre) : weight, chest, waist, arms, thighs, calves, body_fat, notes
CREATE TABLE "body_measurements" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_body_measurements_date" ON "body_measurements" ("date");

-- Photos de progression | chiffré (clé du coffre) : angle, media_id, notes
CREATE TABLE "progress_photos" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_progress_photos_date" ON "progress_photos" ("date");

-- Repas
CREATE TABLE "nutrition_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "meal" TEXT NOT NULL CHECK ("meal" IN ('petit_dej','dejeuner','diner','collation','eau')),
  "description" TEXT,
  "calories" INTEGER,
  "protein" INTEGER,
  "carbs" INTEGER,
  "fat" INTEGER,
  "water_ml" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_nutrition_records_date" ON "nutrition_records" ("date");

-- Exercices personnels
CREATE TABLE "exercises" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "name" TEXT NOT NULL,
  "alt_name" TEXT,
  "muscle" TEXT NOT NULL CHECK ("muscle" IN ('pectoraux','dos','epaules','biceps','triceps','quadriceps','ischios','fessiers','mollets','tronc','mobilite','cardio')),
  "secondary" TEXT,
  "equipment" TEXT,
  "difficulty" TEXT NOT NULL CHECK ("difficulty" IN ('debutant','intermediaire','avance')),
  "instructions" TEXT,
  "execution" TEXT,
  "mistakes" TEXT,
  "sets" INTEGER,
  "reps" TEXT,
  "rest_s" INTEGER,
  "safety" TEXT,
  "source_url" TEXT
);

-- Programmes
CREATE TABLE "workouts" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "name" TEXT NOT NULL,
  "weekdays" TEXT,
  "notes" TEXT,
  "active" INTEGER NOT NULL CHECK ("active" IN (0,1))
);

-- Exercices du programme
CREATE TABLE "workout_exercises" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "workout_id" TEXT NOT NULL REFERENCES "workouts"(id),
  "exercise_id" TEXT NOT NULL,
  "position" INTEGER NOT NULL,
  "sets" INTEGER NOT NULL,
  "reps" TEXT NOT NULL,
  "weight" REAL,
  "rest_s" INTEGER NOT NULL
);
CREATE INDEX "ix_workout_exercises_workout_id" ON "workout_exercises" ("workout_id");

-- Séances de musculation
CREATE TABLE "workout_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "workout_id" TEXT REFERENCES "workouts"(id),
  "name" TEXT NOT NULL,
  "started_at" TEXT,
  "duration_min" INTEGER,
  "effort" INTEGER,
  "knee_pain" INTEGER,
  "status" TEXT NOT NULL CHECK ("status" IN ('en_cours','terminee')),
  "notes" TEXT
);
CREATE INDEX "ix_workout_sessions_date" ON "workout_sessions" ("date");
CREATE INDEX "ix_workout_sessions_workout_id" ON "workout_sessions" ("workout_id");

-- Séries
CREATE TABLE "workout_sets" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "session_id" TEXT NOT NULL REFERENCES "workout_sessions"(id),
  "exercise_id" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "set_no" INTEGER NOT NULL,
  "reps" INTEGER,
  "weight" REAL,
  "done" INTEGER NOT NULL CHECK ("done" IN (0,1))
);
CREATE INDEX "ix_workout_sets_session_id" ON "workout_sets" ("session_id");
CREATE INDEX "ix_workout_sets_exercise_id" ON "workout_sets" ("exercise_id");
CREATE INDEX "ix_workout_sets_date" ON "workout_sets" ("date");

-- Suivi du genou | chiffré (clé du coffre) : right_strength, left_strength, pain, swelling, instability, giving_way, flexion, extension, balance_right, balance_left, tolerance, recovery, notes
CREATE TABLE "rehabilitation_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_rehabilitation_records_date" ON "rehabilitation_records" ("date");

-- Validation des exercices de rééducation
CREATE TABLE "rehabilitation_exercises" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "exercise_id" TEXT NOT NULL,
  "status" TEXT NOT NULL CHECK ("status" IN ('non_verifie','approuve','interdit')),
  "clinician" TEXT,
  "approved_on" TEXT,
  "sets" TEXT,
  "notes" TEXT
);

-- Exercices de rééducation faits
CREATE TABLE "rehabilitation_logs" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "exercise_id" TEXT NOT NULL,
  "sets" INTEGER,
  "reps" TEXT,
  "pain" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_rehabilitation_logs_date" ON "rehabilitation_logs" ("date");

-- Consignes du kiné | chiffré (clé du coffre) : clinician, body
CREATE TABLE "physio_instructions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_physio_instructions_date" ON "physio_instructions" ("date");

-- Tests de force | chiffré (clé du coffre) : test, right_value, left_value, unit, assessor, notes
CREATE TABLE "strength_tests" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_strength_tests_date" ON "strength_tests" ("date");

-- Critères de reprise
CREATE TABLE "readiness_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "criterion" TEXT NOT NULL,
  "status" TEXT NOT NULL CHECK ("status" IN ('non_evalue','en_progres','atteint')),
  "assessed_by" TEXT,
  "assessed_on" TEXT,
  "notes" TEXT
);

-- Autorisations médicales | chiffré (clé du coffre) : cleared, clinician, role, given_on, conditions
CREATE TABLE "medical_clearances" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "activity" TEXT NOT NULL CHECK ("activity" IN ('course','sauts','sprint','impact','triathlon'))
);

-- Rendez-vous | chiffré (clé du coffre) : time, title, notes
CREATE TABLE "appointments" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('kine','medecin','admin','autre')),
  "status" TEXT NOT NULL CHECK ("status" IN ('prevu','present','manque','reporte'))
);
CREATE INDEX "ix_appointments_date" ON "appointments" ("date");

-- Course à pied
CREATE TABLE "running_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('marche_course','continu','marche')),
  "intervals" TEXT,
  "distance_km" REAL,
  "duration_min" REAL NOT NULL,
  "effort" INTEGER,
  "heart_rate" INTEGER,
  "pain" INTEGER,
  "swelling" TEXT CHECK ("swelling" IN ('0','1','2','3')),
  "recovery" TEXT,
  "notes" TEXT
);
CREATE INDEX "ix_running_sessions_date" ON "running_sessions" ("date");

-- Natation
CREATE TABLE "swimming_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "distance_m" INTEGER,
  "duration_min" REAL NOT NULL,
  "technique" TEXT,
  "effort" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_swimming_sessions_date" ON "swimming_sessions" ("date");

-- Vélo
CREATE TABLE "cycling_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "distance_km" REAL,
  "duration_min" REAL NOT NULL,
  "elevation_m" INTEGER,
  "effort" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_cycling_sessions_date" ON "cycling_sessions" ("date");

-- Suivi quotidien | chiffré (clé Mon Parcours) : date, status, triggers, note
CREATE TABLE "recovery_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Déclencheurs | chiffré (clé Mon Parcours) : name
CREATE TABLE "recovery_triggers" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Envies | chiffré (clé Mon Parcours) : date, time, intensity, triggers, outcome, helped
CREATE TABLE "recovery_urges" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Réflexions | chiffré (clé Mon Parcours) : date, trigger_note, feeling, helped, change, proud
CREATE TABLE "recovery_notes" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Mes raisons | chiffré (clé Mon Parcours) : body
CREATE TABLE "recovery_reasons" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Réglages du parcours | chiffré (clé Mon Parcours) : start_date, delay_min, restart_plan
CREATE TABLE "recovery_settings" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Plan d’arrêt du tabac | chiffré (clé Mon Parcours) : baseline_per_day, strategy, start_date, quit_date, step_cigarettes, step_days, pack_price, pack_size, restart_plan
CREATE TABLE "smoking_settings" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Cigarettes | chiffré (clé Mon Parcours) : date, at, count, kind, triggers, note
CREATE TABLE "smoking_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Projets | chiffré (clé du coffre) : name, initial_capital, concept, market, capital_needed, risks, instagram, tiktok, website, notes
CREATE TABLE "businesses" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('principal','second'))
);

-- Produits | chiffré (clé du coffre) : model, purchase_price, selling_price, supplier_id, location, min_stock, description, thumb, media_id
CREATE TABLE "products" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "name" TEXT NOT NULL,
  "brand" TEXT,
  "sku" TEXT,
  "category" TEXT,
  "archived" INTEGER NOT NULL CHECK ("archived" IN (0,1))
);
CREATE INDEX "ix_products_business_id" ON "products" ("business_id");
CREATE INDEX "ix_products_name" ON "products" ("name");

-- Mouvements de stock | chiffré (clé du coffre) : unit_cost, purchase_id, note
CREATE TABLE "inventory_movements" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "product_id" TEXT NOT NULL REFERENCES "products"(id),
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('initial','achat','vente','retour','casse','correction')),
  "qty" INTEGER NOT NULL,
  "sale_id" TEXT REFERENCES "sales"(id)
);
CREATE INDEX "ix_inventory_movements_product_id" ON "inventory_movements" ("product_id");
CREATE INDEX "ix_inventory_movements_business_id" ON "inventory_movements" ("business_id");
CREATE INDEX "ix_inventory_movements_date" ON "inventory_movements" ("date");
CREATE INDEX "ix_inventory_movements_sale_id" ON "inventory_movements" ("sale_id");

-- Fournisseurs | chiffré (clé du coffre) : name, contact, products, notes
CREATE TABLE "suppliers" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id)
);
CREATE INDEX "ix_suppliers_business_id" ON "suppliers" ("business_id");

-- Achats fournisseurs | chiffré (clé du coffre) : qty, unit_cost, paid, notes
CREATE TABLE "purchases" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "date" TEXT NOT NULL,
  "supplier_id" TEXT REFERENCES "suppliers"(id),
  "product_id" TEXT NOT NULL REFERENCES "products"(id)
);
CREATE INDEX "ix_purchases_business_id" ON "purchases" ("business_id");
CREATE INDEX "ix_purchases_date" ON "purchases" ("date");
CREATE INDEX "ix_purchases_supplier_id" ON "purchases" ("supplier_id");

-- Clients | chiffré (clé du coffre) : name, phone, address, preferences, notes
CREATE TABLE "customers" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id)
);
CREATE INDEX "ix_customers_business_id" ON "customers" ("business_id");

-- Ventes | chiffré (clé du coffre) : discount, delivery_cost, other_cost, backorder, notes
CREATE TABLE "sales" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "date" TEXT NOT NULL,
  "channel" TEXT NOT NULL CHECK ("channel" IN ('instagram','tiktok','site','direct','autre')),
  "customer_id" TEXT REFERENCES "customers"(id),
  "status" TEXT NOT NULL CHECK ("status" IN ('validee','annulee'))
);
CREATE INDEX "ix_sales_business_id" ON "sales" ("business_id");
CREATE INDEX "ix_sales_date" ON "sales" ("date");
CREATE INDEX "ix_sales_customer_id" ON "sales" ("customer_id");

-- Articles vendus | chiffré (clé du coffre) : product_name, unit_price, unit_cost
CREATE TABLE "sale_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "sale_id" TEXT NOT NULL REFERENCES "sales"(id),
  "product_id" TEXT NOT NULL REFERENCES "products"(id),
  "date" TEXT NOT NULL,
  "qty" INTEGER NOT NULL
);
CREATE INDEX "ix_sale_items_sale_id" ON "sale_items" ("sale_id");
CREATE INDEX "ix_sale_items_product_id" ON "sale_items" ("product_id");
CREATE INDEX "ix_sale_items_business_id" ON "sale_items" ("business_id");
CREATE INDEX "ix_sale_items_date" ON "sale_items" ("date");

-- Paiements | chiffré (clé du coffre) : amount, method
CREATE TABLE "sale_payments" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "sale_id" TEXT NOT NULL REFERENCES "sales"(id),
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('paiement','remboursement'))
);
CREATE INDEX "ix_sale_payments_sale_id" ON "sale_payments" ("sale_id");
CREATE INDEX "ix_sale_payments_business_id" ON "sale_payments" ("business_id");
CREATE INDEX "ix_sale_payments_date" ON "sale_payments" ("date");

-- Retours | chiffré (clé du coffre) : amount, cost_back, restocked, reason
CREATE TABLE "sale_returns" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "sale_id" TEXT NOT NULL REFERENCES "sales"(id),
  "item_id" TEXT NOT NULL REFERENCES "sale_items"(id),
  "date" TEXT NOT NULL,
  "qty" INTEGER NOT NULL
);
CREATE INDEX "ix_sale_returns_sale_id" ON "sale_returns" ("sale_id");
CREATE INDEX "ix_sale_returns_business_id" ON "sale_returns" ("business_id");
CREATE INDEX "ix_sale_returns_date" ON "sale_returns" ("date");

-- Dépenses professionnelles | chiffré (clé du coffre) : amount, note
CREATE TABLE "business_expenses" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "date" TEXT NOT NULL,
  "category" TEXT NOT NULL CHECK ("category" IN ('publicite','livraison','emballage','approvisionnement','site','autre'))
);
CREATE INDEX "ix_business_expenses_business_id" ON "business_expenses" ("business_id");
CREATE INDEX "ix_business_expenses_date" ON "business_expenses" ("date");

-- Idées et notes | chiffré (clé du coffre) : title, body
CREATE TABLE "business_ideas" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "kind" TEXT NOT NULL CHECK ("kind" IN ('idee','marketing','instagram','tiktok','site','clients','concurrent','produit','fournisseur')),
  "status" TEXT NOT NULL CHECK ("status" IN ('ouverte','convertie','classee'))
);
CREATE INDEX "ix_business_ideas_business_id" ON "business_ideas" ("business_id");

-- Campagnes | chiffré (clé du coffre) : name, channel, start_date, end_date, budget, goal, status, results
CREATE TABLE "campaigns" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id)
);
CREATE INDEX "ix_campaigns_business_id" ON "campaigns" ("business_id");

-- Calendrier de contenu
CREATE TABLE "content_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "date" TEXT NOT NULL,
  "channel" TEXT NOT NULL CHECK ("channel" IN ('instagram','tiktok','site','direct','autre')),
  "title" TEXT NOT NULL,
  "format" TEXT CHECK ("format" IN ('reel','photo','carrousel','story','article')),
  "status" TEXT NOT NULL CHECK ("status" IN ('idee','produit','publie')),
  "notes" TEXT
);
CREATE INDEX "ix_content_items_business_id" ON "content_items" ("business_id");
CREATE INDEX "ix_content_items_date" ON "content_items" ("date");

-- Objectifs commerciaux | chiffré (clé du coffre) : metric, target, notes
CREATE TABLE "business_targets" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "month" TEXT NOT NULL
);
CREATE INDEX "ix_business_targets_business_id" ON "business_targets" ("business_id");

-- Coûts et revenus estimés | chiffré (clé du coffre) : label, amount
CREATE TABLE "business_estimates" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "kind" TEXT NOT NULL CHECK ("kind" IN ('cout_unique','cout_mensuel','revenu_mensuel'))
);
CREATE INDEX "ix_business_estimates_business_id" ON "business_estimates" ("business_id");

-- Liste de lancement
CREATE TABLE "project_checklist" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "business_id" TEXT NOT NULL REFERENCES "businesses"(id),
  "title" TEXT NOT NULL,
  "done" INTEGER NOT NULL CHECK ("done" IN (0,1))
);
CREATE INDEX "ix_project_checklist_business_id" ON "project_checklist" ("business_id");

-- Catégories de dépenses
CREATE TABLE "expense_categories" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "name" TEXT NOT NULL,
  "position" INTEGER NOT NULL
);

-- Dépenses personnelles | chiffré (clé du coffre) : amount, method, note
CREATE TABLE "personal_expenses" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "category_id" TEXT NOT NULL REFERENCES "expense_categories"(id)
);
CREATE INDEX "ix_personal_expenses_date" ON "personal_expenses" ("date");
CREATE INDEX "ix_personal_expenses_category_id" ON "personal_expenses" ("category_id");

-- Budgets | chiffré (clé du coffre) : category_id, amount
CREATE TABLE "budgets" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Objectifs d’épargne | chiffré (clé du coffre) : title, kind, target, deadline, notes
CREATE TABLE "savings_goals" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Mouvements d’épargne | chiffré (clé du coffre) : kind, amount, note
CREATE TABLE "savings_transactions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "goal_id" TEXT NOT NULL REFERENCES "savings_goals"(id),
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_savings_transactions_goal_id" ON "savings_transactions" ("goal_id");
CREATE INDEX "ix_savings_transactions_date" ON "savings_transactions" ("date");

-- Dossier militaire | chiffré (clé du coffre) : target_date, next_action, reminder, submitted_on
CREATE TABLE "military_dossier" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Pièces du dossier | chiffré (clé du coffre) : title, collected, notes
CREATE TABLE "military_checklist_items" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Séances d’espagnol
CREATE TABLE "spanish_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "duration_min" INTEGER NOT NULL,
  "activity" TEXT NOT NULL CHECK ("activity" IN ('vocabulaire','grammaire','ecoute','oral','lecture','ecriture','revision')),
  "topic" TEXT,
  "difficulty" TEXT CHECK ("difficulty" IN ('1','2','3','4','5')),
  "learned" TEXT,
  "notes" TEXT
);
CREATE INDEX "ix_spanish_sessions_date" ON "spanish_sessions" ("date");

-- Vocabulaire
CREATE TABLE "vocabulary" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "word" TEXT NOT NULL,
  "translation" TEXT NOT NULL,
  "example" TEXT,
  "added_on" TEXT NOT NULL,
  "due_date" TEXT NOT NULL,
  "interval_days" INTEGER,
  "ease" REAL,
  "reps" INTEGER
);
CREATE INDEX "ix_vocabulary_due_date" ON "vocabulary" ("due_date");
CREATE INDEX "ix_vocabulary_word" ON "vocabulary" ("word");

-- Points de grammaire
CREATE TABLE "spanish_topics" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "level" TEXT NOT NULL CHECK ("level" IN ('A1','A2','B1')),
  "status" TEXT NOT NULL CHECK ("status" IN ('a_voir','en_cours','acquis')),
  "notes" TEXT
);

-- Livres
CREATE TABLE "books" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "author" TEXT,
  "pages_total" INTEGER,
  "status" TEXT NOT NULL CHECK ("status" IN ('a_lire','en_cours','termine','arrete')),
  "finished_on" TEXT,
  "notes" TEXT
);

-- Séances de lecture
CREATE TABLE "reading_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "book_id" TEXT NOT NULL REFERENCES "books"(id),
  "pages" INTEGER NOT NULL,
  "duration_min" INTEGER,
  "highlight" TEXT,
  "note" TEXT
);
CREATE INDEX "ix_reading_records_date" ON "reading_records" ("date");
CREATE INDEX "ix_reading_records_book_id" ON "reading_records" ("book_id");

-- Compétences
CREATE TABLE "skills" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "title" TEXT NOT NULL,
  "theme" TEXT NOT NULL CHECK ("theme" IN ('confiance','communication','leadership','discipline','gestion','lecture','parole','critique','emotions','temps','responsabilite','famille','valeurs','mariage','vie')),
  "objective" TEXT,
  "target_hours" REAL
);

-- Pratique
CREATE TABLE "skill_sessions" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "skill_id" TEXT NOT NULL REFERENCES "skills"(id),
  "duration_min" INTEGER NOT NULL,
  "notes" TEXT
);
CREATE INDEX "ix_skill_sessions_date" ON "skill_sessions" ("date");
CREATE INDEX "ix_skill_sessions_skill_id" ON "skill_sessions" ("skill_id");

-- Journal | chiffré (clé du coffre) : well, done, neglected, learned, grateful, family, improve, free
CREATE TABLE "journal_entries" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL
);
CREATE INDEX "ix_journal_entries_date" ON "journal_entries" ("date");

-- Famille et proches | chiffré (clé du coffre) : title, duration_min, notes
CREATE TABLE "family_moments" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('famille','parents','proches','engagement'))
);
CREATE INDEX "ix_family_moments_date" ON "family_moments" ("date");

-- Dates importantes | chiffré (clé du coffre) : title, date, yearly, notes
CREATE TABLE "important_dates" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Voyages et sorties | chiffré (clé du coffre) : title, date, status, budget, notes
CREATE TABLE "travels" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Sommeil
CREATE TABLE "sleep_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "bedtime" TEXT NOT NULL,
  "wake" TEXT NOT NULL,
  "planned_wake" TEXT,
  "quality" TEXT CHECK ("quality" IN ('1','2','3','4','5')),
  "morning_done" INTEGER NOT NULL CHECK ("morning_done" IN (0,1)),
  "notes" TEXT
);
CREATE INDEX "ix_sleep_records_date" ON "sleep_records" ("date");

-- Temps d’écran
CREATE TABLE "screen_time_records" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "date" TEXT NOT NULL,
  "total_min" INTEGER NOT NULL,
  "social_min" INTEGER,
  "unproductive_min" INTEGER,
  "notes" TEXT
);
CREATE INDEX "ix_screen_time_records_date" ON "screen_time_records" ("date");

-- Plan de sommeil
CREATE TABLE "sleep_plan" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "start_date" TEXT NOT NULL,
  "start_wake" TEXT NOT NULL,
  "target_wake" TEXT NOT NULL,
  "sleep_hours" REAL NOT NULL,
  "step_min" INTEGER NOT NULL,
  "step_days" INTEGER NOT NULL
);

-- Images | chiffré (clé du coffre) : data, mime
CREATE TABLE "media" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT
);

-- Tables internes à l'appareil
CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT);
CREATE TABLE synchronization_queue (id TEXT PRIMARY KEY NOT NULL, table_name TEXT NOT NULL, record_id TEXT NOT NULL, queued_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, blocked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE synchronization_conflicts (id TEXT PRIMARY KEY NOT NULL, table_name TEXT NOT NULL, record_id TEXT NOT NULL, remote_row TEXT NOT NULL, remote_rev INTEGER NOT NULL, detected_at TEXT NOT NULL);
CREATE TABLE backup_history (id TEXT PRIMARY KEY NOT NULL, created_at TEXT NOT NULL, kind TEXT NOT NULL, location TEXT NOT NULL, size INTEGER NOT NULL, checksum TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0);
