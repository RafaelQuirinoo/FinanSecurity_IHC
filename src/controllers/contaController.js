const query = require("../utils/query");

exports.criar = async (req, res) => {
    const { nome, saldo = 0 } = req.body;
    if (!nome || Number(saldo) < 0 || !Number.isFinite(Number(saldo))) {
        return res.status(400).json({ erro: "Informe nome e um saldo válido." });
    }
    const result = await query(
        "INSERT INTO contas (usuario_id, nome, saldo) VALUES (?, ?, ?)",
        [req.usuarioId, nome, saldo]
    );
    res.status(201).json({ id: result.insertId, usuario_id: req.usuarioId, nome, saldo });
};

exports.listar = async (req, res) => {
    res.json(await query(
        "SELECT * FROM contas WHERE usuario_id = ? ORDER BY id DESC",
        [req.usuarioId]
    ));
};
