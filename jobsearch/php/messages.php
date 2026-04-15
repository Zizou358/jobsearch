<?php
require_once '../includes/config.php';
$action = $_GET['action'] ?? '';
$db = getDB();

switch ($action) {

    case 'envoyer':
        requireLogin();
        $d    = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $dest = (int)($d['destinataire_id'] ?? 0);
        $cont = sanitize($d['contenu'] ?? '');
        $suj  = sanitize($d['sujet'] ?? '');
        if (!$dest || !$cont) jsonResponse(['error' => 'Champs requis'], 400);

        $db->prepare("INSERT INTO messages (expediteur_id,destinataire_id,sujet,contenu) VALUES(?,?,?,?)")
           ->execute([$_SESSION['user_id'], $dest, $suj, $cont]);

        $u = currentUser();
        createNotif($dest, 'message', $u['prenom'].' '.$u['nom'].' vous a écrit.');
        jsonResponse(['success' => true]);

    case 'inbox':
        requireLogin();
        $s = $db->prepare(
            "SELECT m.*,u.nom AS exp_nom,u.prenom AS exp_prenom
             FROM messages m JOIN utilisateurs u ON m.expediteur_id=u.id
             WHERE m.destinataire_id=? ORDER BY m.date_envoi DESC"
        );
        $s->execute([$_SESSION['user_id']]);
        jsonResponse($s->fetchAll());

    case 'sent':
        requireLogin();
        $s = $db->prepare(
            "SELECT m.*,u.nom AS dest_nom,u.prenom AS dest_prenom
             FROM messages m JOIN utilisateurs u ON m.destinataire_id=u.id
             WHERE m.expediteur_id=? ORDER BY m.date_envoi DESC"
        );
        $s->execute([$_SESSION['user_id']]);
        jsonResponse($s->fetchAll());

    case 'marquer_lu':
        requireLogin();
        $id = (int)($_GET['id'] ?? 0);
        $db->prepare("UPDATE messages SET lu=1 WHERE id=? AND destinataire_id=?")
           ->execute([$id, $_SESSION['user_id']]);
        jsonResponse(['success' => true]);

    case 'notifications':
        requireLogin();
        $s = $db->prepare(
            "SELECT * FROM notifications WHERE utilisateur_id=?
             ORDER BY date_creation DESC LIMIT 20"
        );
        $s->execute([$_SESSION['user_id']]);
        jsonResponse($s->fetchAll());

    case 'unread_count':
        requireLogin();
        $m = $db->prepare("SELECT COUNT(*) FROM messages WHERE destinataire_id=? AND lu=0");
        $m->execute([$_SESSION['user_id']]);
        $n = $db->prepare("SELECT COUNT(*) FROM notifications WHERE utilisateur_id=? AND lu=0");
        $n->execute([$_SESSION['user_id']]);
        jsonResponse(['messages' => (int)$m->fetchColumn(), 'notifs' => (int)$n->fetchColumn()]);

    case 'notif_lu':
        requireLogin();
        $db->prepare("UPDATE notifications SET lu=1 WHERE utilisateur_id=?")
           ->execute([$_SESSION['user_id']]);
        jsonResponse(['success' => true]);

    default:
        jsonResponse(['error' => 'Action inconnue'], 400);
}