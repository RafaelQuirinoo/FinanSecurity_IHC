const fs = require("fs");
const path = require("path");
const mysql = require("mysql2");
const { nome, config, pool } = require("./database");

// Roda ao iniciar: tenta criar o banco e depois cria as tabelas e categorias.
// Banco hospedado geralmente já vem criado e não deixa executar CREATE DATABASE,
// então se essa etapa falhar o erro é ignorado e seguimos usando o banco existente (DB_NAME).
module.exports = function createTables(callback) {
    const tabelas = fs.readFileSync(path.join(__dirname, "../../database/create.sql"), "utf8");

    const conexao = mysql.createConnection(config);
    conexao.query("CREATE DATABASE IF NOT EXISTS `" + nome + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", () => {
        conexao.end();
        pool.query(tabelas, (error) => {
            if (error) return callback(error);
            pool.query("SHOW COLUMNS FROM revisoes LIKE 'status'", (erroColuna, colunas) => {
                if (erroColuna) return callback(erroColuna);
                if (colunas.length) return callback(null);
                pool.query(
                    "ALTER TABLE revisoes ADD COLUMN status ENUM('pendente','em_analise','aprovada','recusada') NOT NULL DEFAULT 'pendente'",
                    callback
                );
            });
        });
    });
};
