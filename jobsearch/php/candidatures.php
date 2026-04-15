<?php
require_once '../includes/config.php';
$action = $_GET['action'] ?? '';
$db = getDB();

switch ($action) {

    case 'postuler':
        requireRole('candidat');
        $d = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $oid = (int)($d['offre_id'] ?? 0);
        $lettre = sanitize($d['lettre_motiv'] ?? '');
        $cid = $_SESSION['user_id'];

        $c = $db->prepare("SELECT id FROM candidatures WHERE candidat_id=? AND offre_id=?");
        $c->execute([$cid, $oid]);
        if ($c->fetch()) jsonResponse(['error' => 'Déjà postulé'], 409);

        $o = $db->prepare("SELECT recruteur_id,titre FROM offres_emploi WHERE id=?");
        $o->execute([$oid]);
        $offre = $o->fetch();

        $db->prepare("INSERT INTO candidatures (candidat_id,offre_id,lettre_motiv) VALUES(?,?,?)")
           ->execute([$cid, $oid, $lettre]);

        if ($offre) {
            $u = currentUser();
            createNotif($offre['recruteur_id'], 'candidature',
                $u['prenom'].' '.$u['nom'].' a postulé : '.$offre['titre']);
        }
        jsonResponse(['success' => true]);

    case 'mes_candidatures':
        requireRole('candidat');
        $s = $db->prepare(
            "SELECT c.*,o.titre AS offre_titre,o.type_contrat,o.localisation,r.entreprise
             FROM candidatures c
             JOIN offres_emploi o ON c.offre_id=o.id
             JOIN recruteurs r ON o.recruteur_id=r.id
             WHERE c.candidat_id=? ORDER BY c.date_depot DESC"
        );
        $s->execute([$_SESSION['user_id']]);
        jsonResponse($s->fetchAll());

    case 'recues':
        requireRole('recruteur');
        $oid = (int)($_GET['offre_id'] ?? 0);
        $sql = "SELECT c.*,o.titre AS offre_titre,u.nom,u.prenom,u.email,
                       ca.titre_profil,ca.competences,ca.localisation AS cloc
                FROM candidatures c
                JOIN offres_emploi o ON c.offre_id=o.id
                JOIN utilisateurs u ON c.candidat_id=u.id
                LEFT JOIN candidats ca ON c.candidat_id=ca.id
                WHERE o.recruteur_id=?";
        $p = [$_SESSION['user_id']];
        if ($oid) { $sql .= ' AND c.offre_id=?'; $p[] = $oid; }
        $sql .= ' ORDER BY c.date_depot DESC';
        $s = $db->prepare($sql); $s->execute($p);
        jsonResponse($s->fetchAll());

    case 'statut':
        requireRole('recruteur');
        $d = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($d['id'] ?? 0);
        $st = $d['statut'] ?? '';
        if (!in_array($st, ['envoyee','vue','retenue','refusee']))
            jsonResponse(['error' => 'Statut invalide'], 400);

        $c = $db->prepare(
            "SELECT c.candidat_id,o.titre FROM candidatures c
             JOIN offres_emploi o ON c.offre_id=o.id
             WHERE c.id=? AND o.recruteur_id=?"
        );
        $c->execute([$id, $_SESSION['user_id']]);
        $row = $c->fetch();
        if (!$row) jsonResponse(['error' => 'Non trouvé'], 404);

        $db->prepare("UPDATE candidatures SET statut=? WHERE id=?")->execute([$st, $id]);

        $msgs = [
            'vue'     => 'Votre candidature pour "'.$row['titre'].'" a été vue.',
            'retenue' => 'Votre candidature pour "'.$row['titre'].'" est retenue !',
            'refusee' => 'Votre candidature pour "'.$row['titre'].'" n\'est pas retenue.',
        ];
        if (isset($msgs[$st]))
            createNotif($row['candidat_id'], 'candidature', $msgs[$st]);

        jsonResponse(['success' => true]);

    default:
        jsonResponse(['error' => 'Action inconnue'], 400);
}