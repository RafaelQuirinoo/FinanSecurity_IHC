const express = require("express");
const asyncRoute = require("../utils/asyncRoute");
const autenticar = require("../utils/autenticar");
const autenticarAdmin = require("../utils/autenticarAdmin");
const usuarios = require("../controllers/usuarioController");
const contas = require("../controllers/contaController");
const categorias = require("../controllers/categoriaController");
const movimentacoes = require("../controllers/movimentacaoController");
const revisoes = require("../controllers/revisaoController");
const notificacoes = require("../controllers/notificacaoController");

const router = express.Router();

// Rotas públicas
router.post("/usuarios", asyncRoute(usuarios.criar));
router.post("/login", asyncRoute(usuarios.login));

// Rotas administrativas usam uma chave separada do login dos usuários.
router.get("/admin/revisoes", autenticarAdmin, asyncRoute(revisoes.listarTodas));
router.put("/admin/revisoes/:id", autenticarAdmin, asyncRoute(revisoes.atualizarStatus));

// Tudo daqui para baixo exige token de usuário
router.use(autenticar);

router.get("/me", asyncRoute(usuarios.me));

router.post("/contas", asyncRoute(contas.criar));
router.get("/contas", asyncRoute(contas.listar));
router.put("/contas/:id", asyncRoute(contas.atualizar));
router.delete("/contas/:id", asyncRoute(contas.excluir));

router.get("/categorias", asyncRoute(categorias.listar));

router.post("/movimentacoes", asyncRoute(movimentacoes.criar));
router.get("/movimentacoes", asyncRoute(movimentacoes.listar));
router.get("/movimentacoes/resumo", asyncRoute(movimentacoes.resumo));
router.get("/movimentacoes/:id", asyncRoute(movimentacoes.detalhar));
router.put("/movimentacoes/:id", asyncRoute(movimentacoes.atualizar));
router.delete("/movimentacoes/:id", asyncRoute(movimentacoes.excluir));

router.post("/revisoes", asyncRoute(revisoes.criar));
router.get("/revisoes", asyncRoute(revisoes.listar));

router.get("/notificacoes", asyncRoute(notificacoes.listar));
router.put("/notificacoes/:id/lida", asyncRoute(notificacoes.marcarComoLida));

module.exports = router;
