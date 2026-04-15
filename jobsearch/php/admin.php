<?php
require_once '../includes/config.php';
$action = $_GET['action'] ?? '';
$db = getDB();

switch ($action) {

    case 'stats':
        requireRole('administrateur');
        $stats = [];
        foreach ([
            'users'        => "SELECT COUNT(*) FROM utilisateurs",
            'candidats'    => "SELECT COUNT(*) FROM utilisateurs WHERE role='candidat'",
            'recruteurs'   => "SELECT COUNT(*) FROM utilisateurs WHERE role='recruteur'",
            'offres'       => "SELECT COUNT(*) FROM offres_emploi WHERE statut='active'",
            'candidatures' => "SELECT COUNT(*) FROM candidatures",
            'messages'     => "SELECT COUNT(*) FROM messages",
        ] as $key => $sql) {
            $stats[$key] = (int)$db->query($sql)->fetchColumn();
        }
        jsonResponse($stats);

    case 'users':
        requireRole('administrateur');
        $role = $_GET['role'] ?? '';
        $sql = "SELECT id,nom,prenom,email,role,actif,created_at FROM utilisateurs";
        $p = [];
        if ($role) { $sql .= " WHERE role=?"; $p[] = $role; }
        $sql .= " ORDER BY created_at DESC";
        $s = $db->prepare($sql); $s->execute($p);
        jsonResponse($s->fetchAll());

    case 'toggle_user':
        requireRole('administrateur');
        $d = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($d['id'] ?? 0);
        $db->prepare("UPDATE utilisateurs SET actif = NOT actif WHERE id=? AND role != 'administrateur'")
           ->execute([$id]);
        jsonResponse(['success' => true]);

    case 'delete_user':
        requireRole('administrateur');
        $id = (int)($_GET['id'] ?? 0);
        $db->prepare("DELETE FROM utilisateurs WHERE id=? AND role != 'administrateur'")->execute([$id]);
        jsonResponse(['success' => true]);

    case 'offres':
        requireRole('administrateur');
        $s = $db->prepare(
            "SELECT o.*,r.entreprise,u.nom AS rec_nom
             FROM offres_emploi o
             JOIN recruteurs r ON o.recruteur_id=r.id
             JOIN utilisateurs u ON o.recruteur_id=u.id
             ORDER BY o.date_publication DESC"
        );
        $s->execute();
        jsonResponse($s->fetchAll());

    case 'toggle_offre':
        requireRole('administrateur');
        $d = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $id = (int)($d['id'] ?? 0);
        $st = $d['statut'] ?? 'active';
        $db->prepare("UPDATE offres_emploi SET statut=? WHERE id=?")->execute([$st, $id]);
        jsonResponse(['success' => true]);

    default:
        jsonResponse(['error' => 'Action inconnue'], 400);
}