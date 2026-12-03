const fs = require("fs");
const path = require("path");
const mysql = require("mysql2");
const { nome, config, pool } = require("./database");

// Ao iniciar, tenta criar o banco e depois cria as tabelas.
// Se o CREATE DATABASE falhar, segue usando o banco que já existe.
module.exports = function createTables(callback) {
    const tabelas = fs.readFileSync(path.join(__dirname, "../../database/create.sql"), "utf8");

    const conexao = mysql.createConnection(config);

    // Evita que um erro de conexão derrube o app.
    conexao.on("error", (err) => {
        console.error("Erro na conexão inicial:", err.code, err.message);
    });

    conexao.query("CREATE DATABASE IF NOT EXISTS `" + nome + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci", (erroBanco) => {
        if (erroBanco) {
            console.error("CREATE DATABASE falhou:", erroBanco.code, erroBanco.message);
        }

        // destroy() não dá erro se a conexão já caiu.
        conexao.destroy();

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
