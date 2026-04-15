<?php
require_once '../includes/config.php';

// Accept JSON payload (fetch with application/json) and fallback to form fields
$input = json_decode(file_get_contents('php://input'), true);
if (is_array($input)) {
    $_POST = array_merge($_POST, $input);
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';

switch ($action) {

    case 'register':
        $nom      = sanitize($_POST['nom'] ?? '');
        $prenom   = sanitize($_POST['prenom'] ?? '');
        $email    = filter_var($_POST['email'] ?? '', FILTER_SANITIZE_EMAIL);
        $password = $_POST['password'] ?? '';
        $role     = in_array($_POST['role'] ?? '', ['candidat','recruteur']) ? $_POST['role'] : 'candidat';

        if (!$nom || !$prenom || !$email || !$password)
            jsonResponse(['error' => 'Champs obligatoires manquants'], 400);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL))
            jsonResponse(['error' => 'Email invalide'], 400);
        if (strlen($password) < 6)
            jsonResponse(['error' => 'Mot de passe trop court'], 400);

        $db = getDB();
        $c = $db->prepare("SELECT id FROM utilisateurs WHERE email=?");
        $c->execute([$email]);
        if ($c->fetch()) jsonResponse(['error' => 'Email déjà utilisé'], 409);

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $db->prepare("INSERT INTO utilisateurs (nom,prenom,email,mot_de_passe,role) VALUES(?,?,?,?,?)")
           ->execute([$nom, $prenom, $email, $hash, $role]);
        $id = (int)$db->lastInsertId();

        if ($role === 'candidat') {
            $db->prepare("INSERT INTO candidats (id) VALUES(?)")->execute([$id]);
        } else {
            $ent = sanitize($_POST['entreprise'] ?? 'Mon entreprise');
            $db->prepare("INSERT INTO recruteurs (id,entreprise) VALUES(?,?)")->execute([$id, $ent]);
        }
        jsonResponse(['success' => true, 'message' => 'Compte créé !']);

    case 'login':
        $email    = filter_var($_POST['email'] ?? '', FILTER_SANITIZE_EMAIL);
        $password = $_POST['password'] ?? '';
        if (!$email || !$password) jsonResponse(['error' => 'Champs requis'], 400);

        $db = getDB();
        $s = $db->prepare("SELECT * FROM utilisateurs WHERE email=? AND actif=1");
        $s->execute([$email]);
        $u = $s->fetch();

        if (!$u || !password_verify($password, $u['mot_de_passe']))
            jsonResponse(['error' => 'Identifiants incorrects'], 401);

        $_SESSION['user_id'] = $u['id'];
        $_SESSION['user'] = [
            'id'     => $u['id'],   'nom'    => $u['nom'],
            'prenom' => $u['prenom'], 'email' => $u['email'],
            'role'   => $u['role'],   'photo' => $u['photo'],
        ];
        jsonResponse(['success' => true, 'user' => $_SESSION['user']]);

    case 'logout':
        session_destroy();
        jsonResponse(['success' => true]);

    case 'me':
        isLoggedIn()
            ? jsonResponse(['success' => true, 'user' => currentUser()])
            : jsonResponse(['error' => 'Non connecté'], 401);

    default:
        jsonResponse(['error' => 'Action inconnue :'.json_encode($action)], 400);
}