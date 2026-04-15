CREATE DATABASE IF NOT EXISTS jobsearch CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE jobsearch;

CREATE TABLE utilisateurs (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    nom          VARCHAR(100) NOT NULL,
    prenom       VARCHAR(100) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    mot_de_passe VARCHAR(255) NOT NULL,
    role         ENUM('candidat','recruteur','administrateur') NOT NULL DEFAULT 'candidat',
    photo        VARCHAR(255) DEFAULT NULL,
    telephone    VARCHAR(20)  DEFAULT NULL,
    actif        TINYINT(1)   NOT NULL DEFAULT 1,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE candidats (
    id               INT PRIMARY KEY,
    titre_profil     VARCHAR(150)  DEFAULT NULL,
    cv               VARCHAR(255)  DEFAULT NULL,
    competences      TEXT          DEFAULT NULL,
    experience       TEXT          DEFAULT NULL,
    formation        TEXT          DEFAULT NULL,
    disponibilite    DATE          DEFAULT NULL,
    localisation     VARCHAR(100)  DEFAULT NULL,
    salaire_souhaite DECIMAL(10,2) DEFAULT NULL,
    FOREIGN KEY (id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE recruteurs (
    id          INT PRIMARY KEY,
    entreprise  VARCHAR(150) NOT NULL,
    secteur     VARCHAR(100) DEFAULT NULL,
    siret       VARCHAR(20)  DEFAULT NULL,
    site_web    VARCHAR(255) DEFAULT NULL,
    description TEXT         DEFAULT NULL,
    adresse     VARCHAR(255) DEFAULT NULL,
    FOREIGN KEY (id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE offres_emploi (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    recruteur_id       INT          NOT NULL,
    titre              VARCHAR(200) NOT NULL,
    description        TEXT         NOT NULL,
    competences        TEXT         DEFAULT NULL,
    localisation       VARCHAR(150) DEFAULT NULL,
    type_contrat       ENUM('CDI','CDD','Stage','Freelance','Alternance') NOT NULL DEFAULT 'CDI',
    salaire_min        DECIMAL(10,2) DEFAULT NULL,
    salaire_max        DECIMAL(10,2) DEFAULT NULL,
    experience_requise VARCHAR(100)  DEFAULT NULL,
    date_publication   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    date_expiration    DATE          DEFAULT NULL,
    statut             ENUM('active','fermee','archivee') NOT NULL DEFAULT 'active',
    vues               INT NOT NULL DEFAULT 0,
    FOREIGN KEY (recruteur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE candidatures (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    candidat_id    INT  NOT NULL,
    offre_id       INT  NOT NULL,
    lettre_motiv   TEXT DEFAULT NULL,
    statut         ENUM('envoyee','vue','retenue','refusee') NOT NULL DEFAULT 'envoyee',
    date_depot     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    note_recruteur TEXT     DEFAULT NULL,
    UNIQUE KEY uniq_cand (candidat_id, offre_id),
    FOREIGN KEY (candidat_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
    FOREIGN KEY (offre_id)    REFERENCES offres_emploi(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE messages (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    expediteur_id   INT  NOT NULL,
    destinataire_id INT  NOT NULL,
    sujet           VARCHAR(200) DEFAULT NULL,
    contenu         TEXT NOT NULL,
    lu              TINYINT(1) NOT NULL DEFAULT 0,
    date_envoi      DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (expediteur_id)   REFERENCES utilisateurs(id) ON DELETE CASCADE,
    FOREIGN KEY (destinataire_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notifications (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    utilisateur_id INT NOT NULL,
    type           ENUM('candidature','message','offre','systeme') NOT NULL DEFAULT 'systeme',
    message        VARCHAR(255) NOT NULL,
    lien           VARCHAR(255) DEFAULT NULL,
    lu             TINYINT(1)  NOT NULL DEFAULT 0,
    date_creation  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Données de test
INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, role) VALUES
('Admin',  'Super', 'admin@job.cm',     '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'administrateur'),
('Mbarga', 'Jean',  'jean@job.cm',      '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'candidat'),
('Kamga',  'Paul',  'recruteur@job.cm', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'recruteur');
-- Mot de passe pour tous : password

INSERT INTO candidats (id, titre_profil, competences, localisation, disponibilite)
VALUES (2, 'Développeur Web Full Stack', 'PHP, JavaScript, MySQL', 'Yaoundé', '2026-04-01');

INSERT INTO recruteurs (id, entreprise, secteur, adresse)
VALUES (3, 'TechCameroun SARL', 'Informatique', 'Yaoundé');

INSERT INTO offres_emploi (recruteur_id, titre, description, localisation, type_contrat, salaire_min, salaire_max, competences)
VALUES
(3, 'Développeur PHP Senior', 'Nous cherchons un développeur PHP expérimenté.', 'Yaoundé', 'CDI', 400000, 700000, 'PHP, MySQL, Laravel'),
(3, 'Designer UI/UX', 'Création de maquettes et interfaces.', 'Douala', 'CDD', 200000, 350000, 'Figma, Adobe XD, CSS');