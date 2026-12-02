const jwt = require("jsonwebtoken");

// Protege as rotas: exige "Authorization: Bearer <token>" e guarda o id do usuário em req.usuarioId.
module.exports = function autenticar(req, res, next) {
    const cabecalho = req.headers.authorization || "";
    const token = cabecalho.startsWith("Bearer ") ? cabecalho.slice(7) : "";
    if (!token) {
        return res.status(401).json({ erro: "Faça login para continuar." });
    }
    try {
        req.usuarioId = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }).id;
        next();
    } catch (error) {
        res.status(401).json({ erro: "Sessão expirada. Faça login novamente." });
    }
};
