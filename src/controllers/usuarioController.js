const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const query = require("../utils/query");

function gerarToken(usuario) {
    return jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

exports.criar = async (req, res) => {
    const { nome, email, senha } = req.body;
    if (!nome || !email || !senha) {
        return res.status(400).json({ erro: "Informe nome, email e senha." });
    }
    if (String(senha).length < 6) {
        return res.status(400).json({ erro: "A senha deve ter pelo menos 6 caracteres." });
    }

    const senhaHash = await bcrypt.hash(String(senha), 10);
    const result = await query(
        "INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)",
        [String(nome), String(email), senhaHash]
    );
    const usuario = { id: result.insertId, nome, email };
    res.status(201).json({ token: gerarToken(usuario), usuario });
};

exports.login = async (req, res) => {
    const { email, senha } = req.body;
    if (!email || !senha) {
        return res.status(400).json({ erro: "Informe e-mail e senha." });
    }

    const rows = await query("SELECT id, nome, email, senha FROM usuarios WHERE email = ?", [String(email)]);
    const confere = rows.length > 0 && await bcrypt.compare(String(senha), rows[0].senha);
    // Mesma mensagem para e-mail ou senha errados, para não revelar quais e-mails existem.
    if (!confere) {
        return res.status(401).json({ erro: "E-mail ou senha incorretos." });
    }

    const usuario = { id: rows[0].id, nome: rows[0].nome, email: rows[0].email };
    res.json({ token: gerarToken(usuario), usuario });
};

// Devolve o usuário dono do token (o frontend usa para validar a sessão ao abrir).
exports.me = async (req, res) => {
    const rows = await query("SELECT id, nome, email FROM usuarios WHERE id = ?", [req.usuarioId]);
    if (!rows.length) return res.status(401).json({ erro: "Sessão inválida. Faça login novamente." });
    res.json(rows[0]);
};
