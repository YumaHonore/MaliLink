
-- =====================================================
-- BASE DE DONNÉES MALILINK v2.1
-- Application de gestion des biens immobiliers
-- =====================================================

CREATE DATABASE IF NOT EXISTS malilink_db;
USE malilink_db;

-- =====================================================
-- TABLE AGENTS
-- =====================================================

CREATE TABLE agents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(100),
    telephone VARCHAR(30),
    email VARCHAR(100),
    poste VARCHAR(100),
    date_embauche DATE
);

INSERT INTO agents (nom, telephone, email, poste, date_embauche) VALUES
('Jean Mukendi', '+243970000001', 'jean@malilink.com', 'Agent Immobilier', '2024-01-15'),
('Patrick Kabeya', '+243970000002', 'patrick@malilink.com', 'Gestionnaire', '2023-11-10'),
('Grace Ilunga', '+243970000003', 'grace@malilink.com', 'Commerciale', '2025-02-20');

-- =====================================================
-- TABLE CLIENTS
-- =====================================================

CREATE TABLE clients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(100),
    telephone VARCHAR(30),
    email VARCHAR(100),
    adresse TEXT,
    type_client VARCHAR(50)
);

INSERT INTO clients (nom, telephone, email, adresse, type_client) VALUES
('Roger Yuma', '+243810000001', 'roger@gmail.com', 'Lubumbashi, RDC', 'Acheteur'),
('Daniel Kasongo', '+243810000002', 'daniel@gmail.com', 'Kinshasa, RDC', 'Locataire'),
('Sarah Mutombo', '+243810000003', 'sarah@gmail.com', 'Likasi, RDC', 'Investisseur');

-- =====================================================
-- TABLE BIENS IMMOBILIERS
-- =====================================================

CREATE TABLE biens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titre VARCHAR(150),
    type_bien VARCHAR(50),
    localisation VARCHAR(150),
    prix DECIMAL(12,2),
    statut VARCHAR(50),
    description TEXT
);

INSERT INTO biens (titre, type_bien, localisation, prix, statut, description) VALUES
('Villa Moderne Golf', 'Maison', 'Lubumbashi Golf', 120000, 'Disponible', 'Villa moderne avec piscine'),
('Appartement Centre Ville', 'Appartement', 'Lubumbashi Centre', 85000, 'Loué', 'Appartement de 3 chambres'),
('Parcelle Industrielle', 'Parcelle', 'Quartier Industriel', 50000, 'Disponible', 'Grande parcelle pour projet');

-- =====================================================
-- TABLE PARCELLES
-- =====================================================

CREATE TABLE parcelles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reference_parcelle VARCHAR(100),
    superficie VARCHAR(50),
    localisation VARCHAR(150),
    prix DECIMAL(12,2),
    statut VARCHAR(50)
);

INSERT INTO parcelles (reference_parcelle, superficie, localisation, prix, statut) VALUES
('PAR-001', '20m x 30m', 'Lubumbashi Bel-Air', 25000, 'Disponible'),
('PAR-002', '30m x 40m', 'Kasumbalesa', 40000, 'Vendue');

-- =====================================================
-- TABLE CONTRATS
-- =====================================================

CREATE TABLE contrats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT,
    bien_id INT,
    date_contrat DATE,
    montant DECIMAL(12,2),
    type_contrat VARCHAR(50),
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (bien_id) REFERENCES biens(id)
);

INSERT INTO contrats (client_id, bien_id, date_contrat, montant, type_contrat) VALUES
(1, 1, '2026-01-10', 120000, 'Vente'),
(2, 2, '2026-02-05', 85000, 'Location');

-- =====================================================
-- TABLE PAIEMENTS
-- =====================================================

CREATE TABLE paiements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    contrat_id INT,
    montant DECIMAL(12,2),
    date_paiement DATE,
    mode_paiement VARCHAR(50),
    statut VARCHAR(50),
    FOREIGN KEY (contrat_id) REFERENCES contrats(id)
);

INSERT INTO paiements (contrat_id, montant, date_paiement, mode_paiement, statut) VALUES
(1, 60000, '2026-01-15', 'Virement Bancaire', 'Validé'),
(1, 60000, '2026-02-15', 'Cash', 'Validé'),
(2, 85000, '2026-02-06', 'Mobile Money', 'Validé');

-- =====================================================
-- TABLE VISITES
-- =====================================================

CREATE TABLE visites (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT,
    bien_id INT,
    date_visite DATETIME,
    commentaire TEXT,
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (bien_id) REFERENCES biens(id)
);

INSERT INTO visites (client_id, bien_id, date_visite, commentaire) VALUES
(1, 1, '2026-03-10 10:00:00', 'Client intéressé par la villa'),
(2, 2, '2026-03-12 14:30:00', 'Visite confirmée');

-- =====================================================
-- TABLE DOCUMENTS
-- =====================================================

CREATE TABLE documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titre VARCHAR(150),
    type_document VARCHAR(100),
    date_ajout DATE,
    chemin_fichier VARCHAR(255)
);

INSERT INTO documents (titre, type_document, date_ajout, chemin_fichier) VALUES
('Contrat Villa Golf', 'PDF', '2026-01-10', 'documents/contrat_villa.pdf'),
('Titre Parcelle PAR-001', 'PDF', '2026-02-01', 'documents/parcelle001.pdf');

-- =====================================================
-- TABLE LOCATIONS
-- =====================================================

CREATE TABLE locations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    locataire VARCHAR(100),
    bien_id INT,
    date_debut DATE,
    date_fin DATE,
    loyer_mensuel DECIMAL(12,2),
    FOREIGN KEY (bien_id) REFERENCES biens(id)
);

INSERT INTO locations (locataire, bien_id, date_debut, date_fin, loyer_mensuel) VALUES
('Daniel Kasongo', 2, '2026-02-01', '2027-02-01', 1200);

-- =====================================================
-- TABLE VEHICULES
-- =====================================================

CREATE TABLE vehicules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    marque VARCHAR(100),
    modele VARCHAR(100),
    immatriculation VARCHAR(50),
    statut VARCHAR(50)
);

INSERT INTO vehicules (marque, modele, immatriculation, statut) VALUES
('Toyota', 'Hilux', '1234 ABC', 'Disponible'),
('Nissan', 'Patrol', '5678 XYZ', 'En mission');

-- =====================================================
-- TABLE MAISONS
-- =====================================================

CREATE TABLE maisons (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom_maison VARCHAR(150),
    adresse VARCHAR(150),
    nombre_chambres INT,
    prix DECIMAL(12,2),
    statut VARCHAR(50)
);

INSERT INTO maisons (nom_maison, adresse, nombre_chambres, prix, statut) VALUES
('Maison Bellevue', 'Quartier Golf', 5, 95000, 'Disponible'),
('Maison Horizon', 'Bel-Air', 4, 80000, 'Vendue');

-- =====================================================
-- TABLE IMMEUBLES
-- =====================================================

CREATE TABLE immeubles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom_immeuble VARCHAR(150),
    localisation VARCHAR(150),
    nombre_etages INT,
    statut VARCHAR(50)
);

INSERT INTO immeubles (nom_immeuble, localisation, nombre_etages, statut) VALUES
('Immeuble Kin Plaza', 'Lubumbashi Centre', 6, 'Actif'),
('Immeuble City Tower', 'Golf', 10, 'En construction');

-- =====================================================
-- FIN DE LA BASE DE DONNÉES
-- =====================================================
