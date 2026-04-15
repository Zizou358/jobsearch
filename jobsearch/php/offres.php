<?php
require_once '../includes/config.php';

$action = $_GET['action'] ?? '';
$db = getDB();

switch ($action) {

    case 'list':
        $where = ['o.statut = "active"'];
        $p = [];
        if (!empty($_GET['q'])) {
            $where[] = '(o.titre LIKE ? OR o.description LIKE ? OR o.localisation LIKE ?)';
            $q = '%'.$_GET['q'].'%';
            array_push($p, $q, $q, $q);
        }
        if (!empty($_GET['contrat'])) { $where[] = 'o.type_contrat=?'; $p[] = $_GET['contrat']; }
        if (!empty($_GET['loc']))     { $where[] = 'o.localisation LIKE ?'; $p[] = '%'.$_GET['loc'].'%'; }

        $sql = "SELECT o.*,r.entreprise,r.secteur FROM offres_emploi o
                JOIN recruteurs r ON o.recruteur_id=r.id
                WHERE ".implode(' AND ',$where)." ORDER BY o.date_publication DESC LIMIT 50";
        $s = $db->prepare($sql); $s->execute($p);
        jsonResponse($s->fetchAll());

    case 'detail':
        $id = (int)($_GET['id'] ?? 0);
        $db->prepare("UPDATE offres_emploi SET vues=vues+1 WHERE id=?")->execute([$id]);
        $s = $db->prepare(
            "SELECT o.*,u.nom AS rec_nom,u.email AS rec_email,r.entreprise,r.secteur,r.adresse
             FROM offres_emploi o
             JOIN utilisateurs u ON o.recruteur_id=u.id
             JOIN recruteurs r ON o.recruteur_id=r.id
             WHERE o.id=?"
        );
        $s->execute([$id]);
        $o = $s->fetch();
        $o ? jsonResponse($o) : jsonResponse(['error' => 'Offre introuvable'], 404);

    case 'create':
        requireRole('recruteur');
        $d = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $titre = sanitize($d['titre'] ?? '');
        $desc  = sanitize($d['description'] ?? '');
        if (!$titre || !$desc) jsonResponse(['error' => 'Titre et description requis'], 400);

        $db->prepare(
            "INSERT INTO offres_emploi
             (recruteur_id,titre,description,localisation,type_contrat,salaire_min,salaire_max,competences,date_expiration)
             VALUES (?,?,?,?,?,?,?,?,?)"
        )->execute([
            $_SESSION['user_id'], $titre, $desc,
            sanitize($d['localisation'] ?? ''),
            $d['type_contrat'] ?? 'CDI',
            ($d['salaire_min'] ?? null) ?: null,
            ($d['salaire_max'] ?? null) ?: null,
            sanitize($d['competences'] ?? ''),
            ($d['date_expiration'] ?? null) ?: null
        ]);
        jsonResponse(['success' => true, 'id' => $db->lastInsertId()]);

    case 'update':
        requireRole('recruteur');
        $d  = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($d['id'] ?? 0);
        $db->prepare(
            "UPDATE offres_emploi SET titre=?,description=?,localisation=?,type_contrat=?,
             salaire_min=?,salaire_max=?,competences=?,date_expiration=?,statut=?
             WHERE id=? AND recruteur_id=?"
        )->execute([
            sanitize($d['titre'] ?? ''), sanitize($d['description'] ?? ''),
            sanitize($d['localisation'] ?? ''), $d['type_contrat'] ?? 'CDI',
            ($d['salaire_min'] ?? null) ?: null, ($d['salaire_max'] ?? null) ?: null,
            sanitize($d['competences'] ?? ''), ($d['date_expiration'] ?? null) ?: null,
            $d['statut'] ?? 'active', $id, $_SESSION['user_id']
        ]);
        jsonResponse(['success' => true]);

    case 'delete':
        requireRole('recruteur');
        $id = (int)($_GET['id'] ?? 0);
        $db->prepare("UPDATE offres_emploi SET statut='archivee' WHERE id=? AND recruteur_id=?")
           ->execute([$id, $_SESSION['user_id']]);
        jsonResponse(['success' => true]);

    case 'mes_offres':
        requireRole('recruteur');
        $s = $db->prepare(
            "SELECT o.*,COUNT(c.id) AS nb_cand FROM offres_emploi o
             LEFT JOIN candidatures c ON c.offre_id=o.id
             WHERE o.recruteur_id=? GROUP BY o.id ORDER BY o.date_publication DESC"
        );
        $s->execute([$_SESSION['user_id']]);
        jsonResponse($s->fetchAll());

    default:
        jsonResponse(['error' => 'Action inconnue'], 400);
}